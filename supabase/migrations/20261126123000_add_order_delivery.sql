alter table public.shop_orders
  add column if not exists delivery jsonb;
