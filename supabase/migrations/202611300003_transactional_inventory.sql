-- Truck Stop AI Business OS — transactional stock primitives
-- Apply after 001_initial_schema.sql and 002_owner_read_only.sql.
-- These RPCs are service-role-only. The Vercel server must authenticate the owner
-- before invoking them and must never expose the service-role key to the browser.

alter table public.inventory_movements
  add column if not exists operation_key text;

create unique index if not exists inventory_movements_operation_key_uidx
  on public.inventory_movements(operation_key)
  where operation_key is not null;

alter table public.stock_reservations
  add column if not exists operation_key text;

create unique index if not exists stock_reservations_operation_key_uidx
  on public.stock_reservations(operation_key)
  where operation_key is not null;

alter table public.products
  add column if not exists current_unit_cost numeric(14,4)
    check (current_unit_cost is null or current_unit_cost >= 0),
  add column if not exists cost_currency char(3)
    check (cost_currency is null or cost_currency in ('GEL','USD','EUR'));

create or replace function public.post_inventory_adjustment(
  p_product_id uuid,
  p_warehouse_id uuid,
  p_quantity_delta integer,
  p_reason text,
  p_operation_key text,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_balance public.inventory_balances%rowtype;
  v_movement_id uuid;
begin
  if auth.role() <> 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_quantity_delta = 0 then
    raise exception 'quantity delta cannot be zero';
  end if;
  if nullif(trim(p_reason), '') is null then
    raise exception 'reason is required';
  end if;
  if nullif(trim(p_operation_key), '') is null then
    raise exception 'idempotency key is required';
  end if;

  select id into v_movement_id
  from public.inventory_movements
  where operation_key = p_operation_key;

  if v_movement_id is not null then
    return jsonb_build_object('ok', true, 'duplicate', true, 'movement_id', v_movement_id);
  end if;

  insert into public.inventory_balances(product_id, warehouse_id, on_hand, reserved)
  values (p_product_id, p_warehouse_id, 0, 0)
  on conflict (product_id, warehouse_id) do nothing;

  select * into v_balance
  from public.inventory_balances
  where product_id = p_product_id and warehouse_id = p_warehouse_id
  for update;

  if v_balance.on_hand + p_quantity_delta < v_balance.reserved then
    raise exception 'adjustment would reduce on-hand below reserved quantity';
  end if;
  if v_balance.on_hand + p_quantity_delta < 0 then
    raise exception 'insufficient stock';
  end if;

  update public.inventory_balances
  set on_hand = on_hand + p_quantity_delta, updated_at = now()
  where product_id = p_product_id and warehouse_id = p_warehouse_id;

  insert into public.inventory_movements(
    product_id, warehouse_id, movement_type, quantity_delta,
    reference_type, note, created_by, operation_key
  ) values (
    p_product_id, p_warehouse_id, 'adjustment', p_quantity_delta,
    'manual_adjustment', trim(p_reason), p_actor_id, p_operation_key
  ) returning id into v_movement_id;

  insert into public.audit_logs(
    actor_type, actor_id, action, entity_type, entity_id, after_data
  ) values (
    'owner', p_actor_id::text, 'inventory.adjustment', 'product', p_product_id::text,
    jsonb_build_object('warehouse_id', p_warehouse_id, 'quantity_delta', p_quantity_delta,
                       'reason', trim(p_reason), 'movement_id', v_movement_id)
  );

  return jsonb_build_object('ok', true, 'duplicate', false, 'movement_id', v_movement_id);
end;
$$;

revoke all on function public.post_inventory_adjustment(uuid,uuid,integer,text,text,uuid) from public, anon, authenticated;
grant execute on function public.post_inventory_adjustment(uuid,uuid,integer,text,text,uuid) to service_role;

create or replace function public.reserve_order_stock(
  p_order_id uuid,
  p_product_id uuid,
  p_warehouse_id uuid,
  p_quantity integer,
  p_operation_key text,
  p_expires_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_balance public.inventory_balances%rowtype;
  v_existing uuid;
  v_reservation_id uuid;
begin
  if auth.role() <> 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_quantity <= 0 then raise exception 'quantity must be positive'; end if;
  if nullif(trim(p_operation_key), '') is null then raise exception 'idempotency key is required'; end if;

  select id into v_existing
  from public.stock_reservations
  where operation_key = p_operation_key;

  if v_existing is not null then
    return jsonb_build_object('ok', true, 'duplicate', true, 'reservation_id', v_existing);
  end if;

  insert into public.inventory_balances(product_id, warehouse_id, on_hand, reserved)
  values (p_product_id, p_warehouse_id, 0, 0)
  on conflict (product_id, warehouse_id) do nothing;

  select * into v_balance
  from public.inventory_balances
  where product_id = p_product_id and warehouse_id = p_warehouse_id
  for update;

  if v_balance.on_hand - v_balance.reserved < p_quantity then
    raise exception 'insufficient available stock';
  end if;

  update public.inventory_balances
  set reserved = reserved + p_quantity, updated_at = now()
  where product_id = p_product_id and warehouse_id = p_warehouse_id;

  insert into public.stock_reservations(
    order_id, product_id, warehouse_id, quantity, status, expires_at, operation_key
  ) values (
    p_order_id, p_product_id, p_warehouse_id, p_quantity, 'active', p_expires_at, p_operation_key
  ) returning id into v_reservation_id;

  insert into public.audit_logs(actor_type, action, entity_type, entity_id, after_data)
  values (
    'system', 'inventory.reserve', 'order', p_order_id::text,
    jsonb_build_object('product_id', p_product_id, 'warehouse_id', p_warehouse_id,
                       'quantity', p_quantity, 'reservation_id', v_reservation_id,
                       'operation_key', p_operation_key)
  );

  return jsonb_build_object('ok', true, 'duplicate', false, 'reservation_id', v_reservation_id);
end;
$$;

revoke all on function public.reserve_order_stock(uuid,uuid,uuid,integer,text,timestamptz) from public, anon, authenticated;
grant execute on function public.reserve_order_stock(uuid,uuid,uuid,integer,text,timestamptz) to service_role;
