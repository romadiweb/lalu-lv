import Link from "next/link";
import type { Order } from "@/lib/admin/orders";
import { paymentStatuses, fulfillmentStatuses, orderReference, formatOrderDate } from "@/lib/order-status";
import { formatPrice } from "@/lib/format";

export function PaymentBadge({ status }: { status: Order["status"] }) {
  return <span className={`order-badge payment-${status}`}>{paymentStatuses[status] ?? status}</span>;
}
export function FulfillmentBadge({ status }: { status: Order["fulfillment_status"] }) {
  return <span className={`order-badge fulfillment-${status}`}>{fulfillmentStatuses[status] ?? status}</span>;
}
export function OrdersTable({ orders }: { orders: Order[] }) {
  return <div className="admin-table-wrap orders-table-wrap"><table className="admin-table orders-table">
    <caption className="sr-only">Pasūtījumi, klienti, summas, maksājumu un izpildes statusi</caption>
    <thead><tr><th>Pasūtījums</th><th>Klients</th><th>Summa</th><th>Apmaksa</th><th>Izpilde</th></tr></thead>
    <tbody>{orders.map(order => <tr key={order.id}>
      <td><Link className="order-ref" href={`/admin/pasutijumi/${order.id}`}>{orderReference(order.order_number)}</Link>
        {order.is_test && <span className="order-test">TESTS</span>}
        <small>{formatOrderDate(order.created_at)}</small></td>
      <td><span>{order.delivery?.name || "Nav norādīts"}</span><small>{order.delivery?.email || "—"}</small></td>
      <td className="order-money">{formatPrice(order.amount_cents,order.currency)}</td>
      <td><PaymentBadge status={order.status} /></td><td><FulfillmentBadge status={order.fulfillment_status} /></td>
    </tr>)}</tbody>
  </table></div>;
}
