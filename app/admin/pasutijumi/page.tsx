import Link from "next/link";
import { listOrders, type OrderFilters } from "@/lib/admin/orders";
import { fulfillmentStatuses, paymentStatuses } from "@/lib/order-status";
import { OrdersTable } from "./order-ui";
import { RefreshOrdersButton } from "./order-form";

export default async function OrdersPage({ searchParams }: {searchParams: Promise<Record<string,string|string[]|undefined>>}) {
  const raw = await searchParams;
  const filters: OrderFilters = Object.fromEntries(["q","payment","fulfillment","mode","page"].map(key=>[key,typeof raw[key] === "string" ? raw[key] : undefined]));
  const { rows,total,page,pageCount } = await listOrders(filters);
  function pageUrl(next:number) { const query=new URLSearchParams(); for (const [k,v] of Object.entries(filters)) if(v && k!=="page") query.set(k,v); query.set("page",String(next));return `/admin/pasutijumi?${query}`; }
  return <main className="orders-page">
    <Link className="order-back" href="/admin">CMS pārskats</Link>
    <header className="orders-section-heading"><div><h1>Pasūtījumi</h1><p>Atrodi pasūtījumu, pārbaudi apmaksu un seko izpildei.</p></div><RefreshOrdersButton /></header>
    <form className="orders-filters" action="/admin/pasutijumi">
      <label className="admin-field"><span>Meklēt</span><input type="search" name="q" defaultValue={filters.q} maxLength={120} placeholder="Numurs, klients vai e-pasts" /></label>
      <label className="admin-field"><span>Apmaksa</span><select name="payment" defaultValue={Object.hasOwn(paymentStatuses,filters.payment || "") ? filters.payment : ""}><option value="">Visi maksājumi</option>{Object.entries(paymentStatuses).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
      <label className="admin-field"><span>Izpilde</span><select name="fulfillment" defaultValue={Object.hasOwn(fulfillmentStatuses,filters.fulfillment || "") ? filters.fulfillment : ""}><option value="">Visi statusi</option>{Object.entries(fulfillmentStatuses).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
      <label className="admin-field"><span>Pasūtījumu veids</span><select name="mode" defaultValue={["test","all"].includes(filters.mode || "") ? filters.mode : "live"}><option value="live">Īstie pasūtījumi</option><option value="test">Tikai testi</option><option value="all">Visi, arī testi</option></select></label>
      <button className="admin-button" type="submit">Atlasīt</button>
    </form>
    <div className="orders-list-caption"><span>{total} {total===1?"pasūtījums":"pasūtījumi"}</span><span>{page}. lapa no {pageCount}</span></div>
    {rows.length ? <OrdersTable orders={rows} /> : <section className="orders-empty"><h2>Pasūtījumi nav atrasti</h2><p>Maini atlases nosacījumus vai atgriezies vēlāk, kad būs saņemts jauns pasūtījums.</p><Link className="orders-text-link" href="/admin/pasutijumi?mode=all">Apskatīt visus, arī testus</Link></section>}
    <nav className="orders-pagination" aria-label="Pasūtījumu lapas">{page>1?<Link className="admin-button" href={pageUrl(page-1)}>Iepriekšējā</Link>:<span />}{page<pageCount && <Link className="admin-button" href={pageUrl(page+1)}>Nākamā</Link>}</nav>
  </main>;
}
