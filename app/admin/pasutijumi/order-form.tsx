"use client";
import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { fulfillmentStatuses, type FulfillmentStatus } from "@/lib/order-status";
import { updateOrderAction, recordRefundAction } from "./actions";

export function OrderForm({id,revision,status,note,tracking}: {id:string;revision:number;status:FulfillmentStatus;note:string;tracking:string}) {
  const [state,action,pending]=useActionState(updateOrderAction,{});
  const [selectedStatus,setSelectedStatus]=useState(status);
  const [currentNote,setCurrentNote]=useState(note);
  const [currentTracking,setCurrentTracking]=useState(tracking);
  const [seenRevision,setSeenRevision]=useState(revision);
  if(revision!==seenRevision) { setSeenRevision(revision);setSelectedStatus(status);setCurrentNote(note);setCurrentTracking(tracking); }
  return <form className="order-edit-form" action={action} onReset={event=>event.preventDefault()}>
    <input type="hidden" name="id" value={id} /><input type="hidden" name="revision" value={revision} />
    <label className="admin-field"><span>Izpildes statuss</span><select name="fulfillment_status" value={selectedStatus} onChange={e=>setSelectedStatus(e.target.value as FulfillmentStatus)} disabled={pending}>{Object.entries(fulfillmentStatuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    <label className="admin-field"><span>Sūtījuma izsekošanas numurs</span><input name="tracking_number" value={currentTracking} onChange={e=>setCurrentTracking(e.target.value)} maxLength={120} disabled={pending} /><small>Vajadzīgs, atzīmējot pasūtījumu kā nosūtītu.</small></label>
    <label className="admin-field"><span>Iekšējās piezīmes</span><textarea name="internal_note" value={currentNote} onChange={e=>setCurrentNote(e.target.value)} maxLength={5000} rows={5} disabled={pending} /><small>Redzamas tikai CMS administratoriem.</small></label>
    {state.error && <p className="orders-feedback is-error" role="alert">{state.error}</p>}
    {state.saved && <p className="orders-feedback" role="status">Izmaiņas saglabātas.</p>}
    <button className="admin-button" disabled={pending} type="submit">{pending?"Saglabā…":"Saglabāt izmaiņas"}</button>
    <p className="order-help">Apmaksu apstiprina Paysera. Pasūtījuma atcelšana automātiski neatmaksā naudu; atmaksu veic un pārbaudi Paysera kontā.</p>
  </form>;
}

export function PrintOrderButton() { return <button className="admin-button order-print-button" type="button" onClick={()=>window.print()}>Drukāt pasūtījumu</button>; }

export function RefreshOrdersButton() {
  const router=useRouter();
  const [pending,startTransition]=useTransition();
  return <button className="orders-text-link order-refresh" type="button" disabled={pending} onClick={()=>startTransition(()=>router.refresh())}>{pending?"Atjauno…":"Atjaunot sarakstu"}</button>;
}

export function RefundForm({id,revision}: {id:string;revision:number}) {
  const [state,action,pending]=useActionState(recordRefundAction,{});
  return <details className="order-refund"><summary>Reģistrēt veikto pilno atmaksu</summary><p className="order-help">Naudas atmaksa vispirms jāveic Paysera kontā. Šī darbība tikai reģistrē pabeigtu pilnu atmaksu CMS.</p><form className="order-edit-form" action={action}>
    <input type="hidden" name="id" value={id} /><input type="hidden" name="revision" value={revision} />
    <label className="admin-field"><span>Atmaksas atsauces numurs</span><input name="refund_reference" minLength={3} maxLength={120} required disabled={pending} /></label>
    <label className="order-confirm"><input type="checkbox" name="confirmed" required disabled={pending} />Pilna atmaksa ir pabeigta Paysera kontā.</label>
    {state.error && <p className="orders-feedback is-error" role="alert">{state.error}</p>}
    <button className="admin-button" type="submit" disabled={pending}>{pending?"Saglabā…":"Reģistrēt atmaksu"}</button>
  </form></details>;
}
