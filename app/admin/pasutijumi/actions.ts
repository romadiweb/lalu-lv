"use server";
import { revalidatePath } from "next/cache";
import { saveOrder, recordFullRefund } from "@/lib/admin/orders";
import type { FulfillmentStatus } from "@/lib/order-status";

export async function updateOrderAction(_state: {error?:string; saved?:boolean}, form: FormData): Promise<{error?:string; saved?:boolean}> {
  const id=String(form.get("id") || "");
  const revision=Number(form.get("revision"));
  const status=String(form.get("fulfillment_status") || "") as FulfillmentStatus;
  const note=String(form.get("internal_note") || "").trim();
  const tracking=String(form.get("tracking_number") || "").trim();
  // saveOrder performs authorization before validation, locking and mutation.
  const error=await saveOrder(id,revision,status,note,tracking);
  if(error) return {error};
  revalidatePath("/admin");
  revalidatePath("/admin/pasutijumi");
  revalidatePath(`/admin/pasutijumi/${id}`);
  return {saved:true};
}

export async function recordRefundAction(_state: {error?:string; saved?:boolean}, form: FormData): Promise<{error?:string; saved?:boolean}> {
  const id=String(form.get("id") || "");
  const error=await recordFullRefund(id,Number(form.get("revision")),String(form.get("refund_reference") || ""),form.get("confirmed")==="on");
  if(error) return {error};
  revalidatePath("/admin");
  revalidatePath("/admin/pasutijumi");
  revalidatePath(`/admin/pasutijumi/${id}`);
  return {saved:true};
}
