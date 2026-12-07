import Link from "next/link";
import { getOrderOverview } from "@/lib/admin/orders";
import { formatPrice } from "@/lib/format";
import { OrdersTable } from "./order-ui";

export async function OrdersOverview() {
  const { summary:s, recent } = await getOrderOverview();
  const counters = [
    ["Gaida apmaksu",s.waiting,"payment=pending"], ["Jauni, apmaksāti",s.fresh,"payment=paid&fulfillment=new"],
    ["Tiek gatavoti",s.preparing,"fulfillment=preparing"], ["Gatavi",s.ready,"fulfillment=ready"],
    ["Nosūtīti",s.shipped,"fulfillment=shipped"], ["Pabeigti",s.completed,"fulfillment=completed"],
  ] as const;
  return <section className="orders-overview" aria-labelledby="orders-title">
    <div className="orders-section-heading"><div><h2 id="orders-title">Pasūtījumi</h2><p>Veikala darbi vienuviet. Testa pasūtījumi nav iekļauti.</p></div><Link className="admin-button" href="/admin/pasutijumi">Visi pasūtījumi</Link></div>
    <div className="orders-counters">{counters.map(([label,count,query])=><Link key={label} href={`/admin/pasutijumi?${query}`}><strong>{count}</strong><span>{label}</span></Link>)}</div>
    <div className="orders-revenue"><span>Apmaksāto pasūtījumu kopsumma <small>Visā periodā, ar piegādi</small></span><strong>{formatPrice(Number(s.revenue))}</strong></div>
    {recent.length ? <OrdersTable orders={recent} /> : <div className="orders-empty"><h3>Vēl nav īstu pasūtījumu</h3><p>Pirmais pircēja pasūtījums šeit parādīsies uzreiz pēc apmaksas uzsākšanas.</p>{s.tests > 0 && <Link href="/admin/pasutijumi?mode=test">Apskatīt testa pasūtījumus ({s.tests})</Link>}</div>}
  </section>;
}
