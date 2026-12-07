"use client";
export default function OrdersError({reset}: {reset:()=>void}) { return <main className="orders-page orders-empty"><h1>Pasūtījumus neizdevās ielādēt</h1><p>Pārbaudi savienojumu un mēģini vēlreiz. Pasūtījumu dati nav mainīti.</p><button className="admin-button" onClick={reset}>Mēģināt vēlreiz</button></main>; }
