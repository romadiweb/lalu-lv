export const paymentStatuses = {
  pending: "Gaida apmaksu",
  paid: "Apmaksāts",
  payment_mismatch: "Jāpārbauda maksājums",
  cancelled: "Maksājums atcelts",
  refunded: "Atmaksāts",
} as const;

export const fulfillmentStatuses = {
  new: "Jauns",
  preparing: "Tiek gatavots",
  ready: "Gatavs",
  shipped: "Nosūtīts",
  completed: "Pabeigts",
  cancelled: "Atcelts",
} as const;

export type PaymentStatus = keyof typeof paymentStatuses;
export type FulfillmentStatus = keyof typeof fulfillmentStatuses;

const transitions: Record<FulfillmentStatus, FulfillmentStatus[]> = {
  new: ["preparing", "cancelled"],
  preparing: ["new", "ready", "cancelled"],
  ready: ["preparing", "shipped", "completed", "cancelled"],
  shipped: ["completed"],
  completed: [],
  cancelled: ["new"],
};

export function orderTransitionError(order: { status: PaymentStatus; fulfillment_status: FulfillmentStatus; delivery?: { code?: string } | null }, next: FulfillmentStatus, trackingNumber: string) {
  if (next === order.fulfillment_status) return null;
  if (!transitions[order.fulfillment_status]?.includes(next)) return "Šī statusa maiņa nav atļauta. Vispirms pārbaudi pasūtījuma pašreizējo statusu.";
  if (next !== "new" && next !== "cancelled" && order.status !== "paid") return "Pasūtījumu var apstrādāt tikai pēc apstiprinātas apmaksas.";
  if (next === "shipped" && order.delivery?.code === "pickup") return "Saņemšanai darbnīcā izvēlies statusu “Pabeigts”, kad pasūtījums ir izsniegts.";
  if (next === "shipped" && !trackingNumber.trim()) return "Lai atzīmētu nosūtīšanu, ievadi sūtījuma izsekošanas numuru.";
  if (next === "completed" && order.fulfillment_status === "ready" && order.delivery?.code !== "pickup") return "Pirms piegādes pabeigšanas atzīmē pasūtījumu kā nosūtītu.";
  return null;
}

export function orderReference(number: string | number) {
  return `LALU-${String(number).padStart(5, "0")}`;
}

export function formatOrderDate(date: string | Date) {
  return new Intl.DateTimeFormat("lv-LV", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Riga" }).format(new Date(date));
}
