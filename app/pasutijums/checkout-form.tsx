"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { formatPrice } from "@/lib/format";

type DeliveryOption = { code: string; label: string; destination: string | null; price: number };

const fieldClass = "block w-full rounded-lg border border-[var(--hairline)] px-3 py-2";
const inputClass = `${fieldClass} bg-white`;

export function CheckoutForm({ options }: { options: DeliveryOption[] }) {
  const { items } = useCart();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const option = options.find((entry) => entry.code === code);
  const subtotal = items.reduce((sum, item) => sum + (item.price_cents ?? 0) * item.quantity, 0);

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!option || pending) return;
    const form = new FormData(event.currentTarget);
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/paysera/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map(({ id, quantity, color }) => ({ id, quantity, color })),
          delivery: { code, name: form.get("name"), email: form.get("email"), phone: form.get("phone"), destination: form.get("destination") },
          expectedTotal: subtotal + option.price,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.paymentUrl) throw new Error(result.error ?? "Neizdevās sākt apmaksu.");
      window.location.assign(result.paymentUrl);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Neizdevās sākt apmaksu.");
      setPending(false);
    }
  }

  if (!items.length) return <p>Grozs ir tukšs. <Link className="underline" href="/veikals/">Apskatīt veikalu</Link></p>;

  return (
    <form className="grid gap-6" onSubmit={pay}>
      <section aria-labelledby="checkout-items-title" className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="checkout-items-title" className="text-lg font-semibold">Preces pasūtījumā</h2>
          <Link className="text-sm underline" href="/grozs/">Rediģēt grozu</Link>
        </div>
        <ul className="divide-y divide-[var(--hairline)] rounded-xl border border-[var(--hairline)] bg-white px-3 sm:px-4">
          {items.map((item) => (
            <li key={item.key} className="flex items-start gap-3 py-3">
              {item.image && (
                <div className="relative size-12 shrink-0 overflow-hidden rounded-md bg-[var(--surface-soft)]">
                  <Image src={item.image.url} alt="" fill sizes="48px" className="object-cover" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="break-words font-medium">{item.name}</p>
                <p className="text-sm text-[var(--muted)]">Daudzums: {item.quantity}</p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums">
                {formatPrice(item.price_cents === null ? null : item.price_cents * item.quantity, item.currency)}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <fieldset disabled={pending} className="grid gap-5">
        <label className="grid gap-2">Piegādes veids
          <select className={`${fieldClass} bg-gray-100`} required value={code} onChange={(event) => setCode(event.target.value)}>
            <option value="">Izvēlies piegādes veidu</option>
            {options.map((entry) => <option key={entry.code} value={entry.code}>{entry.label} · {formatPrice(entry.price)}</option>)}
          </select>
        </label>
        <label className="grid gap-2">Vārds un uzvārds<input className={inputClass} name="name" autoComplete="name" required maxLength={120} /></label>
        <label className="grid gap-2">E-pasts<input className={inputClass} name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label className="grid gap-2">Tālrunis<input className={inputClass} name="phone" type="tel" autoComplete="tel" required maxLength={40} /></label>
        {option?.destination && <label className="grid gap-2" key={option.code}>{option.destination}
          <input className={inputClass} name="destination" required maxLength={300} autoComplete={option.code === "latvijas-pasts" ? "street-address" : undefined} />
        </label>}
      </fieldset>
      <dl className="grid gap-2 border-t border-[var(--hairline)] pt-4">
        <div className="flex justify-between"><dt>Preces</dt><dd>{formatPrice(subtotal)}</dd></div>
        <div className="flex justify-between"><dt>Piegāde</dt><dd>{option ? formatPrice(option.price) : "—"}</dd></div>
        <div className="flex justify-between font-semibold"><dt>Kopā</dt><dd>{option ? formatPrice(subtotal + option.price) : "—"}</dd></div>
      </dl>
      <button className="rounded-lg bg-[var(--ink)] px-4 py-3 text-white disabled:opacity-50" type="submit" disabled={!option || pending}>
        {pending ? "Pārsūtām uz Paysera…" : "Apmaksāt ar Paysera"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
