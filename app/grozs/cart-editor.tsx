"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { useCart, type CartItemInput } from "@/components/cart/cart-provider";
import { formatPrice } from "@/lib/format";

type Choice = CartItemInput & { colors: string[]; group: string; available: boolean };

export function CartEditor({ choices }: { choices: Choice[] }) {
  const { items, replaceItem, removeItem, setItemQuantity } = useCart();
  const [message, setMessage] = useState("");
  const byId = new Map(choices.map((choice) => [choice.id, choice]));
  const subtotal = items.reduce((sum, item) => sum + (item.price_cents ?? 0) * item.quantity, 0);

  if (!items.length) return <p>Grozs ir tukšs. <Link className="underline" href="/veikals/">Apskatīt veikalu</Link></p>;

  return (
    <>
      <ul className="grid gap-4">
        {items.map((item) => {
          const current = byId.get(item.id);
          const variants = current ? choices.filter((choice) => choice.group === current.group) : [];
          const label = current?.colors.length ? "Krāsa" : "Variants";
          const selections = variants.flatMap(({ colors, available, ...variant }) =>
            (colors.length ? colors : [undefined]).map((color) => ({
              key: JSON.stringify([variant.id, color ?? ""]),
              available,
              label: color ?? variant.name,
              item: { ...variant, color, name: color ? `${variant.name} — ${color}` : variant.name },
            })),
          );
          const selected = selections.find((choice) => choice.key === item.key);

          return (
            <li className="grid grid-cols-[64px_minmax(0,1fr)] gap-4 rounded-xl border border-[var(--hairline)] bg-white p-4" key={item.key}>
              <Link href={`/veikals/product/${item.slug}/`} aria-label={item.name} className="relative aspect-square overflow-hidden rounded-lg bg-[var(--surface-soft)]">
                {item.image && <Image src={item.image.url} alt="" fill sizes="64px" className="object-cover" />}
              </Link>
              <div className="grid gap-3">
                <Link className="font-semibold hover:underline" href={`/veikals/product/${item.slug}/`}>{item.name}</Link>
                <p>{formatPrice((item.price_cents ?? 0) * item.quantity, item.currency)}</p>
                {selections.length > 1 && (
                  <label className="grid gap-1">
                    {label}
                    <select className="min-h-11 w-full rounded-lg border border-[var(--hairline)] bg-gray-100 px-3" value={selected ? item.key : ""} onChange={(event) => {
                      const choice = selections.find((entry) => entry.key === event.target.value);
                      if (!choice?.available) return;
                      const duplicate = items.find((entry) => entry.key !== item.key && entry.key === choice.key);
                      if (item.quantity + (duplicate?.quantity ?? 0) > 99) {
                        setMessage("Vienam variantam var pasūtīt līdz 99 vienībām.");
                        return;
                      }
                      replaceItem(item.key, choice.item);
                      setMessage("Grozs atjaunināts.");
                    }}>
                      {!selected && <option value="" disabled>Izvēlies variantu</option>}
                      {selections.map((choice) => <option key={choice.key} value={choice.key} disabled={!choice.available}>
                        {choice.label} · {formatPrice(choice.item.price_cents, choice.item.currency)}{choice.available ? "" : " · Nav pieejams"}
                      </option>)}
                    </select>
                  </label>
                )}
                {!selected?.available && <p>Šī izvēle vairs nav pieejama. Izvēlies citu variantu vai noņem preci.</p>}
                {selected?.available && selected.item.price_cents !== item.price_cents && (
                  <button className="justify-self-start underline" type="button" onClick={() => replaceItem(item.key, selected.item)}>
                    Atjaunināt cenu uz {formatPrice(selected.item.price_cents, selected.item.currency)}
                  </button>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="cart-quantity">
                    <button type="button" aria-label={`Samazināt daudzumu: ${item.name}`} disabled={item.quantity <= 1} onClick={() => setItemQuantity(item.key, item.quantity - 1)}>−</button>
                    <span>{item.quantity}</span>
                    <button type="button" aria-label={`Palielināt daudzumu: ${item.name}`} disabled={item.quantity >= 99} onClick={() => setItemQuantity(item.key, item.quantity + 1)}>+</button>
                  </div>
                  <button className="underline" type="button" onClick={() => removeItem(item.key)}>Noņemt</button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="sr-only" role="status">{message}</p>
      <div className="cart-summary">
        <div><span>Preces kopā</span><strong>{formatPrice(subtotal)}</strong></div>
        <Link href="/pasutijums/">Noformēt pasūtījumu</Link>
      </div>
    </>
  );
}
