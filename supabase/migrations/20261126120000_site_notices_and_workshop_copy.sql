create table if not exists public.site_notices (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  is_active boolean not null default false,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.site_notices enable row level security;
revoke all on public.site_notices from anon, authenticated;
grant select on public.site_notices to anon, authenticated;

drop policy if exists "Read active site notices" on public.site_notices;
create policy "Read active site notices"
  on public.site_notices for select to anon, authenticated
  using (is_active);

insert into public.site_notices (id, title, sort_order) values
  ('21cb5ca8-f39a-4a1c-88ba-40824b673baf', 'Pašlaik individuālus pasūtījumus nepieņem', 10),
  ('497e2cf6-09a2-4e9a-b433-b157824a9ab4', 'Atvaļinājumā', 20)
on conflict (id) do nothing;
