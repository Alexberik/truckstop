-- TRUCK STOP inventory foundation: owner-only transactional stock adjustments.
-- Safe to apply after the existing catalog import. Does not create opening stock quantities.

create table if not exists public.warehouses (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_balances (
  product_id uuid not null references public.products(id) on delete restrict,
  warehouse_id uuid not null references public.warehouses(id) on delete restrict,
  on_hand integer not null default 0 check (on_hand >= 0),
  reserved integer not null default 0 check (reserved >= 0),
  updated_at timestamptz not null default now(),
  primary key (product_id, warehouse_id),
  check (reserved <= on_hand)
);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  warehouse_id uuid not null references public.warehouses(id) on delete restrict,
  movement_type text not null,
  quantity_delta integer not null check (quantity_delta <> 0),
  note text not null,
  idempotency_key text unique,
  actor_id uuid references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.inventory_balances
  add column if not exists updated_at timestamptz not null default now();

alter table public.inventory_movements
  add column if not exists warehouse_id uuid references public.warehouses(id),
  add column if not exists movement_type text not null default 'adjustment',
  add column if not exists quantity_delta integer,
  add column if not exists note text,
  add column if not exists idempotency_key text,
  add column if not exists actor_id uuid references auth.users(id);

create unique index if not exists inventory_movements_idempotency_key_uidx
  on public.inventory_movements(idempotency_key)
  where idempotency_key is not null;

create unique index if not exists inventory_balances_product_warehouse_uidx
  on public.inventory_balances(product_id, warehouse_id);

create unique index if not exists warehouses_name_uidx on public.warehouses(name);

insert into public.warehouses(name)
values ('Main warehouse')
on conflict (name) do nothing;

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.inventory_balances enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.warehouses enable row level security;
alter table public.admin_audit_log enable row level security;

grant select on public.inventory_balances, public.inventory_movements, public.warehouses, public.admin_audit_log to authenticated;

drop policy if exists inventory_balances_owner_read on public.inventory_balances;
create policy inventory_balances_owner_read on public.inventory_balances
  for select to authenticated
  using (exists (select 1 from public.user_profiles p where p.id = auth.uid() and p.is_owner = true));

drop policy if exists inventory_movements_owner_read on public.inventory_movements;
create policy inventory_movements_owner_read on public.inventory_movements
  for select to authenticated
  using (exists (select 1 from public.user_profiles p where p.id = auth.uid() and p.is_owner = true));

drop policy if exists warehouses_owner_read on public.warehouses;
create policy warehouses_owner_read on public.warehouses
  for select to authenticated
  using (exists (select 1 from public.user_profiles p where p.id = auth.uid() and p.is_owner = true));

drop policy if exists admin_audit_log_owner_read on public.admin_audit_log;
create policy admin_audit_log_owner_read on public.admin_audit_log
  for select to authenticated
  using (exists (select 1 from public.user_profiles p where p.id = auth.uid() and p.is_owner = true));

create or replace function public.owner_adjust_inventory(
  p_product_id uuid,
  p_warehouse_id uuid,
  p_quantity_delta integer,
  p_note text,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_on_hand integer;
  v_reserved integer;
  v_new_on_hand integer;
  v_movement_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from public.user_profiles p where p.id = auth.uid() and p.is_owner = true
  ) then
    raise exception 'owner_access_required' using errcode = '42501';
  end if;

  if p_quantity_delta is null or p_quantity_delta = 0 then
    raise exception 'quantity_delta_must_be_nonzero';
  end if;
  if p_note is null or length(trim(p_note)) < 3 or length(p_note) > 500 then
    raise exception 'adjustment_note_required';
  end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 16 or length(p_idempotency_key) > 100 then
    raise exception 'invalid_idempotency_key';
  end if;

  select id into v_movement_id
  from public.inventory_movements
  where idempotency_key = p_idempotency_key;
  if v_movement_id is not null then
    return jsonb_build_object('ok', true, 'duplicate', true, 'movement_id', v_movement_id);
  end if;

  if not exists (select 1 from public.products where id = p_product_id) then
    raise exception 'product_not_found';
  end if;
  if not exists (select 1 from public.warehouses where id = p_warehouse_id) then
    raise exception 'warehouse_not_found';
  end if;

  insert into public.inventory_balances(product_id, warehouse_id, on_hand, reserved)
  values (p_product_id, p_warehouse_id, 0, 0)
  on conflict (product_id, warehouse_id) do nothing;

  select on_hand, reserved into v_on_hand, v_reserved
  from public.inventory_balances
  where product_id = p_product_id and warehouse_id = p_warehouse_id
  for update;

  v_new_on_hand := v_on_hand + p_quantity_delta;
  if v_new_on_hand < 0 then
    raise exception 'stock_cannot_be_negative';
  end if;
  if v_new_on_hand < v_reserved then
    raise exception 'stock_below_reserved_quantity';
  end if;

  update public.inventory_balances
  set on_hand = v_new_on_hand, updated_at = now()
  where product_id = p_product_id and warehouse_id = p_warehouse_id;

  insert into public.inventory_movements(
    product_id, warehouse_id, movement_type, quantity_delta, note, idempotency_key, actor_id
  ) values (
    p_product_id, p_warehouse_id, 'adjustment', p_quantity_delta, trim(p_note), p_idempotency_key, auth.uid()
  ) returning id into v_movement_id;

  insert into public.admin_audit_log(actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(), 'inventory.adjustment', 'product', p_product_id,
    jsonb_build_object('warehouse_id', p_warehouse_id, 'quantity_delta', p_quantity_delta,
      'new_on_hand', v_new_on_hand, 'note', trim(p_note), 'movement_id', v_movement_id)
  );

  return jsonb_build_object('ok', true, 'duplicate', false, 'movement_id', v_movement_id,
    'on_hand', v_new_on_hand, 'reserved', v_reserved);
end;
$$;

revoke all on function public.owner_adjust_inventory(uuid, uuid, integer, text, text) from public, anon;
grant execute on function public.owner_adjust_inventory(uuid, uuid, integer, text, text) to authenticated;
