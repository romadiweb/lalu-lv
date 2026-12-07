import "server-only";
import { adminQuery, adminTransaction } from "./db";
import { requireAdmin } from "./auth";
import { fulfillmentStatuses, paymentStatuses, orderTransitionError, type FulfillmentStatus, type PaymentStatus } from "@/lib/order-status";

export type Order = {
  id: string; order_number: string; status: PaymentStatus; fulfillment_status: FulfillmentStatus;
  is_test: boolean; amount_cents: number; currency: string; created_at: string; updated_at: string;
  paid_at: string | null; internal_note: string; tracking_number: string; revision: number;
  provider_request_id: string | null;
  delivery: { code?: string; name?: string; email?: string; phone?: string; destination?: string; price_cents?: number } | null;
  items: Array<{ product_id: string; product_name: string; selected_color?: string; quantity: number; unit_price_cents: number; line_total_cents: number }>;
};
export type OrderEvent = { id: string; event_type: string; payment_status: PaymentStatus; fulfillment_status: FulfillmentStatus; note: string; tracking_number: string; actor: string; created_at: string };
export type OrderFilters = { q?: string; payment?: string; fulfillment?: string; mode?: string; page?: string };
export const ORDER_PAGE_SIZE = 25;

const columns = `id,order_number,status,fulfillment_status,is_test,amount_cents,currency,created_at,updated_at,paid_at,
  internal_note,tracking_number,revision,provider_request_id,delivery,items`;

export async function listOrders(filters: OrderFilters) {
  await requireAdmin();
  const values: unknown[] = [];
  const where: string[] = [];
  function add(sql: string, value: unknown) { values.push(value); where.push(sql.replaceAll("?", `$${values.length}`)); }
  if (filters.mode !== "all") add("is_test = ?", filters.mode === "test");
  if (filters.payment && Object.hasOwn(paymentStatuses, filters.payment)) add("status = ?", filters.payment);
  if (filters.fulfillment && Object.hasOwn(fulfillmentStatuses, filters.fulfillment)) add("fulfillment_status = ?", filters.fulfillment);
  const q = filters.q?.trim().slice(0,120);
  if (q) add("(order_number::text ilike ? or id::text ilike ? or delivery->>'name' ilike ? or delivery->>'email' ilike ?)", `%${q.replace(/^LALU-0*/i, "")}%`);
  const clause = where.length ? `where ${where.join(" and ")}` : "";
  const [total] = await adminQuery<{ count: number }>(`select count(*)::int as count from public.shop_orders ${clause}`,values);
  const pageCount = Math.max(1,Math.ceil(total.count / ORDER_PAGE_SIZE));
  const page = Math.min(pageCount,Math.max(1,parseInt(filters.page || "1",10) || 1));
  const rows = await adminQuery<Order>(`select ${columns} from public.shop_orders ${clause} order by created_at desc,id desc limit ${ORDER_PAGE_SIZE} offset ${(page-1)*ORDER_PAGE_SIZE}`,values);
  return { rows,total:total.count,page,pageCount };
}

export async function getOrder(id: string) {
  await requireAdmin();
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) return null;
  const [order] = await adminQuery<Order>(`select ${columns} from public.shop_orders where id=$1`,[id]);
  if (!order) return null;
  const events = await adminQuery<OrderEvent>("select id,event_type,payment_status,fulfillment_status,note,tracking_number,actor,created_at from public.shop_order_events where order_id=$1 order by created_at desc,id desc limit 200",[id]);
  return { order,events };
}

export async function getOrderOverview() {
  await requireAdmin();
  const [summary] = await adminQuery<{ waiting:number; fresh:number; preparing:number; ready:number; shipped:number; completed:number; revenue:string; tests:number }>(`
    select count(*) filter(where not is_test and status='pending' and fulfillment_status<>'cancelled')::int as waiting,
    count(*) filter(where not is_test and status='paid' and fulfillment_status='new')::int as fresh,
    count(*) filter(where not is_test and status='paid' and fulfillment_status='preparing')::int as preparing,
    count(*) filter(where not is_test and status='paid' and fulfillment_status='ready')::int as ready,
    count(*) filter(where not is_test and fulfillment_status='shipped')::int as shipped,
    count(*) filter(where not is_test and fulfillment_status='completed')::int as completed,
    coalesce(sum(amount_cents) filter(where not is_test and status='paid'),0)::text as revenue,
    count(*) filter(where is_test)::int as tests from public.shop_orders`);
  const recent = await adminQuery<Order>(`select ${columns} from public.shop_orders where not is_test order by created_at desc,id desc limit 5`);
  return { summary,recent };
}

export async function saveOrder(id: string, revision: number, status: FulfillmentStatus, note: string, tracking: string) {
  const admin = await requireAdmin();
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id) || !Number.isSafeInteger(revision) || revision < 0 || !Object.hasOwn(fulfillmentStatuses,status) || note.length > 5000 || tracking.length > 120) {
    return "Nederīgi dati. Pārlādē lapu un pārbaudi ievadīto informāciju.";
  }
  try { return await adminTransaction(async client => {
    const { rows } = await client.query<Order>(`select ${columns} from public.shop_orders where id=$1 for update`,[id]);
    const order = rows[0];
    if (!order) return "Pasūtījums nav atrasts.";
    if (order.revision !== revision) return "Pasūtījums tikko ir mainījies. Pārlādē lapu, pārbaudi jaunākos datus un saglabā vēlreiz.";
    const error = orderTransitionError(order,status,tracking);
    if (error) return error;
    await client.query("select set_config('app.admin_email',$1,true)",[admin.email]);
    await client.query("update public.shop_orders set fulfillment_status=$2,internal_note=$3,tracking_number=$4 where id=$1",[id,status,note,tracking]);
    return null;
  }); } catch {
    console.error("Could not save CMS order changes.");
    return "Izmaiņas neizdevās saglabāt. Pārbaudi savienojumu un mēģini vēlreiz.";
  }
}

export async function recordFullRefund(id: string, revision: number, reference: string, confirmed: boolean) {
  const admin = await requireAdmin();
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id) || !Number.isSafeInteger(revision) || !confirmed || reference.trim().length < 3 || reference.length > 120) {
    return "Apstiprini Paysera kontā pabeigtu pilnu atmaksu un ievadi tās atsauces numuru.";
  }
  try { return await adminTransaction(async client => {
    const {rows:[order]} = await client.query<Order>(`select ${columns} from public.shop_orders where id=$1 for update`,[id]);
    if (!order) return "Pasūtījums nav atrasts.";
    if (order.revision !== revision) return "Pasūtījums tikko ir mainījies. Pārlādē lapu un pārbaudi jaunākos datus.";
    if (order.status !== "paid") return "Pilnu atmaksu var reģistrēt tikai apmaksātam pasūtījumam.";
    const note = `${order.internal_note}\nPilna atmaksa apstiprināta Paysera kontā. Atsauce: ${reference.trim()}`.trim();
    if (note.length > 5000) return "Iekšējās piezīmes ir pārāk garas. Saīsini tās pirms atmaksas reģistrēšanas.";
    await client.query("select set_config('app.admin_email',$1,true)",[admin.email]);
    await client.query("update public.shop_orders set status='refunded',internal_note=$2 where id=$1",[id,note]);
    return null;
  }); } catch {
    console.error("Could not record CMS order refund.");
    return "Atmaksas ierakstu neizdevās saglabāt. Pārlādē lapu un pārbaudi jaunākos datus.";
  }
}
