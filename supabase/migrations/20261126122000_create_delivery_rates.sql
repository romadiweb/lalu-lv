create table if not exists public.delivery_rates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in ('omniva', 'dpd', 'latvijas-pasts', 'pickup')),
  title text not null,
  price_cents integer not null check (price_cents >= 0),
  sort_order integer not null,
  updated_at timestamptz not null default now()
);

alter table public.delivery_rates enable row level security;
revoke all on public.delivery_rates from anon, authenticated;
grant select (code, price_cents) on public.delivery_rates to anon, authenticated;

drop policy if exists "Read delivery rates" on public.delivery_rates;
create policy "Read delivery rates"
  on public.delivery_rates for select to anon, authenticated using (true);

insert into public.delivery_rates (code, title, price_cents, sort_order) values
  ('omniva', 'Omniva Latvija', 309, 10),
  ('dpd', 'DPD paku bode', 325, 20),
  ('latvijas-pasts', 'Latvijas Pasts', 600, 30),
  ('pickup', 'Saņemšana darbnīcā Aizputē', 0, 40)
on conflict (code) do nothing;
