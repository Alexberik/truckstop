-- Truck Stop AI Business OS
-- Initial schema migration. Apply to a NEW Supabase project only after reviewing.
-- Currency amounts are stored as numeric values in their stated currency.
-- Never expose the service-role key to browser code.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  is_owner boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_owner()
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_profiles p
    where p.id = auth.uid() and p.is_owner = true
  );
$$;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  parent_id uuid references public.categories(id),
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  legacy_catalog_id text unique,
  category_id uuid references public.categories(id),
  status text not null default 'draft' check (status in ('draft','active','archived')),
  barcode text,
  default_currency char(3) not null default 'GEL' check (default_currency in ('GEL','USD','EUR')),
  default_markup_percent numeric(8,3) not null default 100 check (default_markup_percent >= 0),
  sale_price numeric(14,2),
  sale_currency char(3) not null default 'GEL' check (sale_currency in ('GEL','USD','EUR')),
  min_stock integer not null default 0 check (min_stock >= 0),
  voltage text,
  public_visible boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.product_translations (
  product_id uuid not null references public.products(id) on delete cascade,
  language char(2) not null check (language in ('en','ru','ka')),
  name text not null,
  description text,
  specs jsonb not null default '[]'::jsonb,
  primary key (product_id, language)
);

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.product_compatibility (
  product_id uuid not null references public.products(id) on delete cascade,
  brand_id uuid not null references public.brands(id) on delete cascade,
  model text,
  primary key (product_id, brand_id, model)
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null,
  alt_text text,
  sort_order integer not null default 0,
  is_primary boolean not null default false
);

create table public.warehouses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.inventory_balances (
  product_id uuid not null references public.products(id),
  warehouse_id uuid not null references public.warehouses(id),
  on_hand integer not null default 0 check (on_hand >= 0),
  reserved integer not null default 0 check (reserved >= 0 and reserved <= on_hand),
  updated_at timestamptz not null default now(),
  primary key (product_id, warehouse_id)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  display_name text,
  preferred_language char(2) check (preferred_language in ('en','ru','ka')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.customer_contacts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  channel_type text not null check (channel_type in ('whatsapp','email','website','facebook','instagram')),
  contact_value text not null,
  verified boolean not null default false,
  marketing_consent_at timestamptz,
  unique (channel_type, contact_value)
);

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  channel_type text not null check (channel_type in ('whatsapp','email','website','facebook','instagram')),
  external_account_id text,
  display_name text,
  enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id),
  channel_id uuid not null references public.channels(id),
  external_thread_id text,
  language char(2) check (language in ('en','ru','ka')),
  status text not null default 'open' check (status in ('open','pending','closed','human_handoff')),
  assigned_to uuid references public.user_profiles(id),
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  unique (channel_id, external_thread_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  external_message_id text,
  direction text not null check (direction in ('inbound','outbound')),
  sender_type text not null check (sender_type in ('customer','owner','ai','system')),
  content text,
  content_type text not null default 'text',
  attachment_metadata jsonb not null default '[]'::jsonb,
  delivery_status text,
  created_at timestamptz not null default now(),
  unique (conversation_id, external_message_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  customer_id uuid references public.customers(id),
  channel_id uuid references public.channels(id),
  conversation_id uuid references public.conversations(id),
  status text not null default 'new' check (status in ('new','confirmed','reserved','paid','processing','ready','shipped','delivered','cancelled','returned','refunded')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','pending','partially_paid','paid','refunded')),
  currency char(3) not null default 'GEL' check (currency in ('GEL','USD','EUR')),
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  discount numeric(14,2) not null default 0 check (discount >= 0),
  delivery_fee numeric(14,2) not null default 0 check (delivery_fee >= 0),
  total numeric(14,2) not null default 0 check (total >= 0),
  customer_note text,
  internal_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  sku_snapshot text not null,
  name_snapshot text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  unit_cost numeric(14,2),
  cost_currency char(3) check (cost_currency in ('GEL','USD','EUR')),
  line_total numeric(14,2) generated always as (quantity * unit_price) stored
);

create table public.stock_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  warehouse_id uuid not null references public.warehouses(id),
  quantity integer not null check (quantity > 0),
  status text not null default 'active' check (status in ('active','released','consumed','expired')),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  warehouse_id uuid not null references public.warehouses(id),
  movement_type text not null check (movement_type in ('opening','receipt','sale','reservation_release','return','write_off','adjustment','transfer_in','transfer_out')),
  quantity_delta integer not null check (quantity_delta <> 0),
  reference_type text,
  reference_id uuid,
  note text,
  created_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now()
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country text,
  email text,
  contact text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id),
  status text not null default 'draft' check (status in ('draft','pending_approval','approved','ordered','partially_received','received','cancelled')),
  currency char(3) not null check (currency in ('GEL','USD','EUR')),
  expected_at date,
  supplier_reference text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity_ordered integer not null check (quantity_ordered > 0),
  unit_cost numeric(14,4) not null check (unit_cost >= 0),
  received_quantity integer not null default 0 check (received_quantity >= 0 and received_quantity <= quantity_ordered)
);

create table public.goods_receipts (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id),
  warehouse_id uuid not null references public.warehouses(id),
  status text not null default 'draft' check (status in ('draft','posted','cancelled')),
  received_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.goods_receipt_items (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references public.goods_receipts(id) on delete cascade,
  purchase_order_item_id uuid not null references public.purchase_order_items(id),
  product_id uuid not null references public.products(id),
  quantity_received integer not null check (quantity_received > 0),
  unit_cost numeric(14,4) not null check (unit_cost >= 0)
);

create table public.landed_costs (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references public.goods_receipts(id) on delete cascade,
  expense_type text not null,
  amount numeric(14,2) not null check (amount >= 0),
  currency char(3) not null check (currency in ('GEL','USD','EUR')),
  allocation_method text not null default 'by_quantity' check (allocation_method in ('by_quantity','by_value','manual'))
);

create table public.price_history (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  old_price numeric(14,2),
  new_price numeric(14,2) not null,
  currency char(3) not null check (currency in ('GEL','USD','EUR')),
  reason text,
  changed_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now()
);

create table public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  base_currency char(3) not null check (base_currency in ('GEL','USD','EUR')),
  quote_currency char(3) not null check (quote_currency in ('GEL','USD','EUR')),
  rate numeric(18,8) not null check (rate > 0),
  source text not null,
  effective_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (base_currency, quote_currency, effective_at),
  check (base_currency <> quote_currency)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id),
  amount numeric(14,2) not null check (amount > 0),
  currency char(3) not null check (currency in ('GEL','USD','EUR')),
  payment_method text,
  status text not null default 'pending' check (status in ('pending','confirmed','failed','refunded')),
  external_reference text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.ai_agents (
  id uuid primary key default gen_random_uuid(),
  agent_key text not null unique,
  display_name text not null,
  enabled boolean not null default false,
  configuration jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.ai_action_proposals (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid references public.ai_agents(id),
  action_type text not null,
  target_type text,
  target_id uuid,
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','executed','failed','expired')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.user_profiles(id)
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_type text not null check (actor_type in ('owner','ai','system','integration')),
  actor_id text,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  request_id text,
  created_at timestamptz not null default now()
);

create index on public.products(status, public_visible);
create index on public.inventory_movements(product_id, created_at desc);
create index on public.orders(status, created_at desc);
create index on public.messages(conversation_id, created_at desc);
create index on public.ai_action_proposals(status, created_at desc);
create index on public.purchase_orders(status, created_at desc);

-- Owner-only access in the first release. No public browser access to operational tables.
do $$
declare t text;
begin
  foreach t in array array[
    'user_profiles','categories','products','product_translations','brands',
    'product_compatibility','product_images','warehouses','inventory_balances',
    'customers','customer_contacts','channels','conversations','messages',
    'orders','order_items','stock_reservations','inventory_movements','suppliers',
    'purchase_orders','purchase_order_items','goods_receipts','goods_receipt_items',
    'landed_costs','price_history','exchange_rates','payments','ai_agents',
    'ai_action_proposals','audit_logs'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;

create trigger user_profiles_updated_at before update on public.user_profiles
for each row execute function public.set_updated_at();
create trigger products_updated_at before update on public.products
for each row execute function public.set_updated_at();
create trigger customers_updated_at before update on public.customers
for each row execute function public.set_updated_at();
create trigger orders_updated_at before update on public.orders
for each row execute function public.set_updated_at();
create trigger purchase_orders_updated_at before update on public.purchase_orders
for each row execute function public.set_updated_at();

insert into public.brands(name) values
  ('DAF'),('MAN'),('Volvo'),('Scania'),('Mercedes')
on conflict (name) do nothing;

insert into public.ai_agents(agent_key, display_name, enabled) values
  ('sales','AI Sales',false),
  ('orders','AI Order Manager',false),
  ('warehouse','AI Warehouse',false),
  ('pricing','AI Pricing',false),
  ('procurement','AI Procurement',false),
  ('analyst','AI Business Analyst',false)
on conflict (agent_key) do nothing;
