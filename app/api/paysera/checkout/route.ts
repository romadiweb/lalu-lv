import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPayseraClient, getPayseraTestFlag, getPublicBaseUrl } from "@/lib/paysera";
import { normalizeCheckoutItems, makeOrderItem, type CheckoutItem, type CheckoutProduct } from "@/lib/checkout-items";
import { deliveryOptions } from "@/lib/delivery-options";

export const runtime = "nodejs";

type CheckoutRequest = {
  items?: CheckoutItem[];
  delivery?: Record<string, unknown>;
  expectedTotal?: number;
};

function readText(value: unknown, maxLength: number) {
  return typeof value === "string" && value.trim().length <= maxLength ? value.trim() : "";
}

export async function POST(request: Request) {
  let body: CheckoutRequest;

  try {
    body = (await request.json()) as CheckoutRequest;
  } catch {
    return NextResponse.json({ error: "Nederīgs pieprasījums." }, { status: 400 });
  }

  const items = normalizeCheckoutItems(body?.items);

  if (!items.length) {
    return NextResponse.json({ error: "Grozs ir tukšs." }, { status: 400 });
  }

  const option = deliveryOptions.find(({ code }) => code === body.delivery?.code);
  const name = readText(body.delivery?.name, 120);
  const email = readText(body.delivery?.email, 254);
  const phone = readText(body.delivery?.phone, 40);
  const destination = option?.destination ? readText(body.delivery?.destination, 300) : null;

  if (!option || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^[+\d\s().-]+$/.test(phone) || phone.replace(/\D/g, "").length < 6 ||
      (option.destination && !destination)) {
    return NextResponse.json({ error: "Aizpildi kontaktinformāciju un piegādes datus." }, { status: 400 });
  }

  let supabase: ReturnType<typeof createAdminClient>;
  let paysera: ReturnType<typeof getPayseraClient>;
  let baseUrl: string;
  try {
    supabase = createAdminClient();
    paysera = getPayseraClient();
    baseUrl = getPublicBaseUrl();
  } catch {
    return NextResponse.json({ error: "Apmaksa pašlaik nav pieejama. Lūdzu, mēģini vēlāk." }, { status: 503 });
  }
  const test = getPayseraTestFlag();
  const { data: rate, error: rateError } = await supabase
    .from("delivery_rates")
    .select("price_cents")
    .eq("code", option.code)
    .single();

  if (rateError || !rate) {
    return NextResponse.json({ error: "Piegādes cena pašlaik nav pieejama." }, { status: 503 });
  }
  const shippingCents = rate.price_cents as number;
  const productIds = items.map((item) => item.id);
  const { data, error } = await supabase
    .from("shop_products")
    .select("id, slug, name, price_cents, currency, stock_status, shop_product_colors(shop_colors(name))")
    .in("id", productIds)
    .eq("status", "published");

  if (error) {
    return NextResponse.json({ error: "Neizdevās pārbaudīt grozu." }, { status: 500 });
  }

  const products = new Map((data as unknown as CheckoutProduct[]).map((product) => [product.id, product]));
  const orderItems = items.map((item) => makeOrderItem(products.get(item.id), item));

  if (orderItems.some((item) => item === null)) {
    return NextResponse.json(
      { error: "Dažas preces vairs nav pieejamas apmaksai." },
      { status: 409 },
    );
  }

  const validOrderItems = orderItems.filter((item): item is NonNullable<typeof item> => item !== null);
  const currency = validOrderItems[0]?.currency ?? "EUR";

  if (currency !== "EUR" || validOrderItems.some((item) => item.currency !== currency)) {
    return NextResponse.json({ error: "Pasūtījuma apmaksa ir pieejama eiro." }, { status: 409 });
  }

  const subtotalCents = validOrderItems.reduce((total, item) => total + item.line_total_cents, 0);
  const amountCents = subtotalCents + shippingCents;

  if (amountCents <= 0) {
    return NextResponse.json({ error: "Pasūtījuma summa nav derīga." }, { status: 400 });
  }

  if (amountCents !== body.expectedTotal) {
    return NextResponse.json({ error: "Pasūtījuma summa ir mainījusies. Pārlādē lapu un pārbaudi cenas." }, { status: 409 });
  }

  const { data: order, error: orderError } = await supabase
    .from("shop_orders")
    .insert({
      amount_cents: amountCents,
      currency,
      status: "pending",
      provider: "paysera",
      is_test: test === 1,
      provider_payload: { test: String(test) },
      items: validOrderItems,
      delivery: { code: option.code, name, email, phone, destination, price_cents: shippingCents },
    })
    .select("id")
    .single();

  if (orderError || !order) {
    return NextResponse.json({ error: "Neizdevās izveidot pasūtījumu." }, { status: 500 });
  }

  const orderId = order.id as string;
  const paymentUrl = paysera.buildPaymentUrl({
    orderid: orderId,
    amount: amountCents,
    currency,
    accepturl: `${baseUrl}/apmaksa/veiksmiga?order=${orderId}`,
    cancelurl: `${baseUrl}/apmaksa/atcelta?order=${orderId}`,
    callbackurl: `${baseUrl}/api/paysera/callback`,
    country: "LV",
    lang: "LAV",
    p_email: email,
    test,
  });

  return NextResponse.json({ paymentUrl });
}
