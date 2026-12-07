import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const password = "test-password";
const env = { PAYSERA_PROJECT_ID: "228494", PAYSERA_PROJECT_PASSWORD: password };

function load(path, imports, processEnv = env) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  const exports = {};
  runInNewContext(outputText, { exports, require: name => imports[name] ?? require(name), process: { env: processEnv }, URL, URLSearchParams, Response, console: { error() {} } });
  return exports;
}
const config = load("../lib/paysera.ts", { "server-only": {} });

function setup({ orderTest = "0", lookupError = false, writeError = false } = {}) {
  const order = { id: "order-1", amount_cents: 1500, currency: "EUR", status: "pending", is_test: orderTest === "1", provider_payload: { test: orderTest } };
  let writes = 0;
  const db = { from() {
    let patch;
    return {
      select() { return this; },
      eq() { return this; },
      async maybeSingle() { return { data: order, error: lookupError ? new Error("offline") : null }; },
      update(value) { patch = value; return this; },
      async in(key, allowed) {
        if (writeError) return { error: new Error("offline") };
        if (allowed.includes(order[key])) { Object.assign(order, patch); writes++; }
        return { error: null };
      },
    };
  } };
  const routes = load("../app/api/paysera/callback/route.ts", {
    "@/lib/supabase/admin": { createAdminClient: () => db },
    "@/lib/paysera": config,
  });
  async function send(fields = {}, method = "GET", validSignature = true) {
    const data = Buffer.from(new URLSearchParams({ projectid: "228494", orderid: "order-1", amount: "1500", currency: "EUR", status: "1", requestid: "payment-1", test: "0", ...fields }).toString()).toString("base64url");
    const ss1 = validSignature ? createHash("md5").update(data + password).digest("hex") : "invalid";
    const params = new URLSearchParams({ data, ss1 });
    return routes[method](new Request("https://www.lalu.lv/api/paysera/callback" + (method === "GET" ? "?" + params : ""), { method, ...(method === "POST" ? { body: params.toString() } : {}) }));
  }
  return { order, send, writes: () => writes };
}

test("test and live payments both use the normal Paysera endpoint", () => {
  assert.equal(config.getPayseraTestFlag(), 1);
  assert.equal(new URL(config.getPayseraClient().buildPaymentUrl({ orderid: "1", amount: 1500, currency: "EUR", accepturl: "https://www.lalu.lv/ok", cancelurl: "https://www.lalu.lv/cancel", callbackurl: "https://www.lalu.lv/callback", test: 1 })).hostname, "bank.paysera.com");
  const live = load("../lib/paysera.ts", { "server-only": {} }, { ...env, PAYSERA_TEST_PAYMENT: "false" });
  assert.equal(live.getPayseraTestFlag(), 0);
  const legacy = load("../lib/paysera.ts", { "server-only": {} }, { ...env, PAYSERA_TEST_PAYMENT: "false", PAYSERA_SANDBOX: "true" });
  assert.equal(legacy.getPayseraTestFlag(), 1);
});

test("production callbacks default to the canonical shop domain", () => {
  const prod = load("../lib/paysera.ts", { "server-only": {} }, { ...env, NODE_ENV: "production", VERCEL_URL: "preview.vercel.app" });
  assert.equal(prod.getPublicBaseUrl(), "https://www.lalu.lv");
  const unsafe = load("../lib/paysera.ts", { "server-only": {} }, { ...env, NODE_ENV: "production", SITE_URL: "http://example.com" });
  assert.throws(() => unsafe.getPublicBaseUrl());
});

test("only a confirmed payment marks the order paid, including POST callbacks", async () => {
  for (const status of ["0", "2", "3", "4"]) {
    const s = setup();
    assert.equal((await s.send({ status })).status, 200);
    assert.equal(s.order.status, "pending");
  }
  const s = setup();
  assert.equal(await (await s.send({}, "POST")).text(), "OK");
  assert.equal(s.order.status, "paid");
  assert.ok(s.order.paid_at);
});

test("rejects forged signatures, missing/wrong project, amount, currency and test mode", async () => {
  for (const fields of [{ projectid: "" }, { projectid: "999" }, { amount: "1" }, { currency: "USD" }, { test: "1" }, { status: "7" }, { requestid: "" }]) {
    const s = setup();
    assert.equal((await s.send(fields)).status, 400);
    assert.equal(s.writes(), 0);
  }
  const s = setup();
  assert.equal((await s.send({}, "GET", false)).status, 400);
  assert.equal(s.writes(), 0);
});

test("test callbacks must match the test order", async () => {
  const s = setup({ orderTest: "1" });
  assert.equal((await s.send()).status, 400);
  assert.equal((await s.send({ test: "1" })).status, 200);
});

test("callback payload cannot override the immutable order test/live mode", async () => {
  const s = setup();
  s.order.provider_payload.test = "1";
  assert.equal((await s.send({test:"1"})).status,400);
  assert.equal(s.writes(),0);
});

test("duplicate and delayed callbacks preserve paid timestamps and terminal states", async () => {
  const s = setup();
  await s.send();
  const paidAt = s.order.paid_at;
  await s.send();
  await s.send({ status: "2" });
  assert.equal(s.order.status, "paid");
  assert.equal(s.order.paid_at, paidAt);
  assert.equal(s.writes(), 1);
  for (const status of ["cancelled", "refunded"]) {
    s.order.status = status;
    await s.send();
    assert.equal(s.order.status, status);
  }
});

test("database failures are not acknowledged so Paysera retries", async () => {
  for (const options of [{ lookupError: true }, { writeError: true }]) {
    assert.equal((await setup(options).send()).status, 503);
  }
});

test("checkout signs the server total, payer email and test flag and stores the original mode", async () => {
  const checkoutItems = load("../lib/checkout-items.ts", {});
  const delivery = load("../lib/delivery-options.ts", {});
  let inserted;
  const db = { from(table) {
    return {
      select() { return this; }, eq() { return this; }, in() { return this; },
      insert(value) { inserted = value; return this; },
      async single() { return { data: table === "delivery_rates" ? { price_cents: 300 } : { id: "order-1" }, error: null }; },
      then(resolve) { return Promise.resolve({ data: [{ id: "product-1", slug: "toy", name: "Toy", price_cents: 1200, currency: "EUR", stock_status: "in_stock", shop_product_colors: [] }], error: null }).then(resolve); },
    };
  } };
  const imports = {
    "next/server": { NextResponse: Response },
    "@/lib/supabase/admin": { createAdminClient: () => db },
    "@/lib/paysera": config,
    "@/lib/checkout-items": checkoutItems,
    "@/lib/delivery-options": delivery,
  };
  const routes = load("../app/api/paysera/checkout/route.ts", imports);
  const option = delivery.deliveryOptions[0];
  const request = expectedTotal => new Request("https://www.lalu.lv/api/paysera/checkout", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ items: [{ id: "product-1", quantity: 1 }], expectedTotal, delivery: { code: option.code, name: "Test Customer", email: "test@example.com", phone: "+37120000000", destination: "Test destination" } }),
  });
  assert.equal((await routes.POST(request(1))).status, 409);
  assert.equal(inserted, undefined);
  const response = await routes.POST(request(1500));
  assert.equal(response.status, 200);
  assert.equal(inserted.amount_cents, 1500);
  assert.equal(inserted.provider_payload.test, "1");
  assert.equal(inserted.is_test, true);
  const url = new URL((await response.json()).paymentUrl);
  const params = new URLSearchParams(Buffer.from(url.searchParams.get("data"), "base64url").toString());
  assert.equal(params.get("amount"), "1500");
  assert.equal(params.get("test"), "1");
  assert.equal(params.get("p_email"), "test@example.com");
  assert.equal(new URL(params.get("callbackurl")).origin, config.getPublicBaseUrl());
  assert.equal(url.searchParams.get("sign"), createHash("md5").update(url.searchParams.get("data") + password).digest("hex"));
  const unavailable = load("../app/api/paysera/checkout/route.ts", { ...imports, "@/lib/paysera": { ...config, getPayseraClient() { throw new Error("Missing password"); } } });
  assert.equal((await unavailable.POST(request(1500))).status, 503);
});
