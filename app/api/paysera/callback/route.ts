import { PaymentStatus, type CallbackQuery, type ParsedCallback } from "paysera-webtopay";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPayseraClient } from "@/lib/paysera";

export const runtime = "nodejs";

async function handleCallback(params: URLSearchParams) {
  const data = params.get("data");
  if (!data) return new Response("Invalid callback", { status: 400 });

  const query: CallbackQuery = {
    data,
    ss1: params.get("ss1") ?? undefined,
    ss2: params.get("ss2") ?? undefined,
    ss3: params.get("ss3") ?? undefined,
  };

  let callback: ParsedCallback;
  try {
    callback = await getPayseraClient().validateCallbackWithExpected(query, {
      projectid: process.env.PAYSERA_PROJECT_ID?.trim(),
    });
  } catch {
    return new Response("Invalid callback", { status: 400 });
  }

  if (!callback.orderid || !callback.requestid ||
      ![0, 1, 2, 3, 4].includes(callback.status)) {
    return new Response("Invalid callback", { status: 400 });
  }

  try {
    const supabase = createAdminClient();
    const { data: order, error } = await supabase
      .from("shop_orders")
      .select("id, amount_cents, currency, status, is_test, provider_payload")
      .eq("id", callback.orderid)
      .eq("provider", "paysera")
      .maybeSingle();

    if (error) throw error;
    if (!order) return new Response("Invalid callback", { status: 400 });

    // Bind callbacks to the mode selected at order creation. Legacy orders are live.
    const expectedTest = typeof order.is_test === "boolean" ? (order.is_test ? "1" : "0") : order.provider_payload?.test ?? "0";
    if (callback.amount !== String(order.amount_cents) ||
        callback.currency !== order.currency ||
        (callback.test ?? "0") !== expectedTest) {
      return new Response("Invalid callback", { status: 400 });
    }

    const isPaid = callback.status === PaymentStatus.SUCCESSFUL;
    const { error: updateError } = await supabase
      .from("shop_orders")
      .update({
        ...(isPaid ? { status: "paid", paid_at: new Date().toISOString() } : {}),
        provider_request_id: callback.requestid,
        provider_payload: { ...callback, test: expectedTest },
      })
      .eq("id", order.id)
      // Atomic guard: retries and delayed callbacks cannot undo a completed payment.
      .in("status", ["pending", "payment_mismatch"]);

    if (updateError) throw updateError;
    return new Response("OK");
  } catch {
    // Paysera must retry temporary storage failures, so do not acknowledge them.
    console.error("Paysera callback could not be saved.");
    return new Response("Callback temporarily unavailable", { status: 503 });
  }
}

export async function GET(request: Request) {
  return handleCallback(new URL(request.url).searchParams);
}

export async function POST(request: Request) {
  try {
    return await handleCallback(new URLSearchParams(await request.text()));
  } catch {
    return new Response("Invalid callback", { status: 400 });
  }
}
