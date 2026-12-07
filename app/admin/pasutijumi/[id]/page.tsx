import Link from "next/link";
import { notFound } from "next/navigation";
import { getOrder } from "@/lib/admin/orders";
import { fulfillmentStatuses, paymentStatuses, formatOrderDate, orderReference } from "@/lib/order-status";
import { formatPrice } from "@/lib/format";
import { deliveryOptions } from "@/lib/delivery-options";
import { PaymentBadge, FulfillmentBadge } from "../order-ui";
import { OrderForm, PrintOrderButton, RefundForm } from "../order-form";

export default async function OrderDetailPage({params}: {params:Promise<{id:string}>}) {
  const {id}=await params;
  const result=await getOrder(id);
  if(!result) notFound();
  const {order,events}=result;
  const delivery=order.delivery;
  const subtotal=order.items.reduce((sum,item)=>sum+item.line_total_cents,0);
  const shipping=delivery?.price_cents ?? order.amount_cents-subtotal;
  return <main className="orders-page order-detail">
    <Link className="order-back" href={`/admin/pasutijumi${order.is_test?"?mode=test":""}`}>Visi pasūtījumi</Link>
    <header className="orders-section-heading"><div><h1>{orderReference(order.order_number)} {order.is_test && <span className="order-test">TESTS</span>}</h1><p>Saņemts {formatOrderDate(order.created_at)}</p><div className="order-statuses"><PaymentBadge status={order.status} /><FulfillmentBadge status={order.fulfillment_status} /></div></div><PrintOrderButton /></header>
    {order.is_test && <p className="order-notice">Testa pasūtījums. Tas nav īsts pirkums un nav jānosūta klientam.</p>}
    {order.status!=="paid" && <p className="order-notice">{order.status==="refunded"?"Maksājums ir atzīmēts kā atmaksāts.":"Nav saņemts veiksmīgas apmaksas apstiprinājums."} Pirms izpildes pārbaudi maksājumu.</p>}
    {order.fulfillment_status==="cancelled" && order.status==="paid" && <p className="order-notice">Pasūtījums ir atcelts, bet maksājums ir saņemts. Pārbaudi, vai nepieciešama atmaksa Paysera kontā.</p>}
    <div className="order-detail-grid"><div className="order-main-column">
      <section className="order-section"><h2>Pasūtītās preces</h2><div className="admin-table-wrap"><table className="admin-table order-items"><thead><tr><th>Prece</th><th>Daudzums</th><th>Cena</th><th>Summa</th></tr></thead><tbody>{order.items.map((item,index)=><tr key={index}><td>{item.product_name}</td><td>{item.quantity}</td><td>{formatPrice(item.unit_price_cents)}</td><td>{formatPrice(item.line_total_cents)}</td></tr>)}</tbody></table></div><dl className="order-totals"><div><dt>Preces</dt><dd>{formatPrice(subtotal)}</dd></div><div><dt>Piegāde</dt><dd>{formatPrice(shipping)}</dd></div><div className="order-total"><dt>Kopā</dt><dd>{formatPrice(order.amount_cents,order.currency)}</dd></div></dl></section>
      <div className="order-contact-grid"><section className="order-section"><h2>Klients</h2><p className="order-customer-name">{delivery?.name || "Nav norādīts"}</p><p>{delivery?.email || "—"}</p><p>{delivery?.phone || "—"}</p></section><section className="order-section"><h2>Piegāde</h2><p className="order-customer-name">{deliveryOptions.find(o=>o.code===delivery?.code)?.label || delivery?.code || "Nav norādīta"}</p><p className="order-pre-wrap">{delivery?.destination || "Saņemšana darbnīcā"}</p>{order.tracking_number && <p>Izsekošana: <strong>{order.tracking_number}</strong></p>}</section></div>
      <section className="order-section"><h2>Apmaksa</h2><dl className="order-facts"><div><dt>Pakalpojums</dt><dd>Paysera</dd></div><div><dt>Statuss</dt><dd>{paymentStatuses[order.status]}</dd></div><div><dt>Apstiprināts</dt><dd>{order.paid_at?formatOrderDate(order.paid_at):"Vēl nav apstiprināts"}</dd></div><div><dt>Maksājuma numurs</dt><dd>{order.provider_request_id || "—"}</dd></div><div><dt>Pasūtījuma ID</dt><dd className="order-id">{order.id}</dd></div></dl></section>
      <section className="order-section order-history-section"><h2>Pasūtījuma vēsture</h2><ol className="order-history">{events.map(event=><li key={event.id}><div><strong>{event.event_type==="created"?"Pasūtījums izveidots":event.event_type==="payment"?`Apmaksa: ${paymentStatuses[event.payment_status]}`:event.event_type==="fulfillment"?`Izpilde: ${fulfillmentStatuses[event.fulfillment_status]}`:"Piezīmes vai izsekošana atjaunota"}</strong><time dateTime={new Date(event.created_at).toISOString()}>{formatOrderDate(event.created_at)}</time></div><p>{event.actor}</p>{event.tracking_number && <p>Izsekošana: {event.tracking_number}</p>}{event.note && <p className="order-pre-wrap">{event.note}</p>}</li>)}</ol></section>
    </div><aside className="order-section order-manage"><h2>Pasūtījuma izpilde</h2><OrderForm id={order.id} revision={order.revision} status={order.fulfillment_status} note={order.internal_note} tracking={order.tracking_number} />{order.status==="paid" && <RefundForm id={order.id} revision={order.revision} />}</aside></div>
  </main>;
}
