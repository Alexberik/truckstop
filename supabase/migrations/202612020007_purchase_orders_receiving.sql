-- TRUCK STOP procurement: owner-only purchase orders and atomic goods receiving.
-- Requires migrations 004 (inventory/audit) and 006 (product image storage is independent).
alter table public.products
  add column if not exists current_unit_cost numeric(14,4),
  add column if not exists cost_currency char(3);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'products_cost_currency_check'
      and conrelid = 'public.products'::regclass
  ) then
    alter table public.products
      add constraint products_cost_currency_check
      check (cost_currency is null or cost_currency in ('GEL','USD','EUR'));
  end if;
end $$;

alter table public.goods_receipts
  add column if not exists idempotency_key text;

create unique index if not exists goods_receipts_idempotency_key_uidx
  on public.goods_receipts(idempotency_key)
  where idempotency_key is not null;

create index if not exists purchase_order_items_order_idx
  on public.purchase_order_items(purchase_order_id);

create index if not exists goods_receipt_items_receipt_idx
  on public.goods_receipt_items(receipt_id);

grant select on public.purchase_orders, public.purchase_order_items,
  public.goods_receipts, public.goods_receipt_items to authenticated;

drop policy if exists purchase_orders_owner_read on public.purchase_orders;
create policy purchase_orders_owner_read on public.purchase_orders
  for select to authenticated using (public.is_owner());

drop policy if exists purchase_order_items_owner_read on public.purchase_order_items;
create policy purchase_order_items_owner_read on public.purchase_order_items
  for select to authenticated using (public.is_owner());

drop policy if exists goods_receipts_owner_read on public.goods_receipts;
create policy goods_receipts_owner_read on public.goods_receipts
  for select to authenticated using (public.is_owner());

drop policy if exists goods_receipt_items_owner_read on public.goods_receipt_items;
create policy goods_receipt_items_owner_read on public.goods_receipt_items
  for select to authenticated using (public.is_owner());

create or replace function public.owner_create_purchase_order(
  p_supplier_id uuid,
  p_currency text,
  p_expected_at date,
  p_supplier_reference text,
  p_notes text,
  p_items jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order_id uuid;
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_unit_cost numeric(14,4);
  v_line_count integer := 0;
begin
  if auth.uid() is null or not exists (
    select 1 from public.user_profiles p where p.id = auth.uid() and p.is_owner = true
  ) then
    raise exception 'owner_access_required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.suppliers where id = p_supplier_id) then
    raise exception 'supplier_not_found';
  end if;
  if p_currency is null or p_currency not in ('GEL','USD','EUR') then
    raise exception 'invalid_currency';
  end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'purchase_order_items_must_be_array';
  end if;
  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 100 then
    raise exception 'purchase_order_requires_1_to_100_items';
  end if;
  if p_supplier_reference is not null and length(p_supplier_reference) > 160 then
    raise exception 'supplier_reference_too_long';
  end if;
  if p_notes is not null and length(p_notes) > 2000 then
    raise exception 'purchase_order_notes_too_long';
  end if;

  insert into public.purchase_orders(
    supplier_id, status, currency, expected_at, supplier_reference, notes
  ) values (
    p_supplier_id, 'ordered', p_currency, p_expected_at,
    nullif(trim(p_supplier_reference), ''), nullif(trim(p_notes), '')
  ) returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    begin
      v_product_id := (v_item->>'product_id')::uuid;
      v_quantity := (v_item->>'quantity')::integer;
      v_unit_cost := (v_item->>'unit_cost')::numeric;
    exception when others then
      raise exception 'invalid_purchase_order_item';
    end;
    if v_quantity is null or v_quantity < 1 or v_quantity > 100000
       or v_unit_cost is null or v_unit_cost < 0 then
      raise exception 'invalid_purchase_order_item_values';
    end if;
    if not exists (select 1 from public.products where id = v_product_id) then
      raise exception 'product_not_found';
    end if;

    insert into public.purchase_order_items(
      purchase_order_id, product_id, quantity_ordered, unit_cost
    ) values (v_order_id, v_product_id, v_quantity, v_unit_cost);
    v_line_count := v_line_count + 1;
  end loop;

  insert into public.admin_audit_log(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'procurement.purchase_order.create', 'purchase_order', v_order_id,
    jsonb_build_object('supplier_id', p_supplier_id, 'currency', p_currency, 'line_count', v_line_count));

  return jsonb_build_object('ok', true, 'purchase_order_id', v_order_id, 'line_count', v_line_count);
end;
$$;

create or replace function public.owner_receive_purchase_order(
  p_purchase_order_id uuid,
  p_warehouse_id uuid,
  p_items jsonb,
  p_note text,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_po record;
  v_receipt_id uuid;
  v_item jsonb;
  v_po_item record;
  v_item_id uuid;
  v_quantity integer;
  v_old_on_hand integer;
  v_new_cost numeric(14,4);
  v_new_status text;
  v_received_count integer := 0;
begin
  if auth.uid() is null or not exists (
    select 1 from public.user_profiles p where p.id = auth.uid() and p.is_owner = true
  ) then
    raise exception 'owner_access_required' using errcode = '42501';
  end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 16
     or length(p_idempotency_key) > 100 then
    raise exception 'invalid_idempotency_key';
  end if;
  if p_note is null or length(trim(p_note)) < 3 or length(p_note) > 500 then
    raise exception 'receipt_note_required';
  end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'receipt_items_must_be_array';
  end if;
  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 100 then
    raise exception 'receipt_requires_1_to_100_items';
  end if;

  select id into v_receipt_id from public.goods_receipts
  where idempotency_key = p_idempotency_key;
  if v_receipt_id is not null then
    return jsonb_build_object('ok', true, 'duplicate', true, 'receipt_id', v_receipt_id);
  end if;

  select * into v_po from public.purchase_orders
  where id = p_purchase_order_id for update;
  if not found then raise exception 'purchase_order_not_found'; end if;
  if v_po.status not in ('ordered','partially_received') then
    raise exception 'purchase_order_not_receivable';
  end if;
  if not exists (select 1 from public.warehouses where id = p_warehouse_id) then
    raise exception 'warehouse_not_found';
  end if;

  insert into public.goods_receipts(
    purchase_order_id, warehouse_id, status, received_at, idempotency_key
  ) values (
    p_purchase_order_id, p_warehouse_id, 'posted', now(), p_idempotency_key
  ) returning id into v_receipt_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    begin
      v_item_id := (v_item->>'purchase_order_item_id')::uuid;
      v_quantity := (v_item->>'quantity_received')::integer;
    exception when others then
      raise exception 'invalid_receipt_item';
    end;
    if v_quantity is null or v_quantity < 1 or v_quantity > 100000 then
      raise exception 'invalid_receipt_quantity';
    end if;

    select poi.id, poi.product_id, poi.quantity_ordered, poi.received_quantity,
           poi.unit_cost, p.current_unit_cost, p.cost_currency
      into v_po_item
      from public.purchase_order_items poi
      join public.products p on p.id = poi.product_id
     where poi.id = v_item_id and poi.purchase_order_id = p_purchase_order_id
     for update of poi, p;
    if not found then raise exception 'purchase_order_item_not_found'; end if;
    if v_quantity > v_po_item.quantity_ordered - v_po_item.received_quantity then
      raise exception 'received_quantity_exceeds_remaining';
    end if;
    if v_po_item.current_unit_cost is not null
       and v_po_item.cost_currency is distinct from v_po.currency then
      raise exception 'product_cost_currency_mismatch';
    end if;

    insert into public.goods_receipt_items(
      receipt_id, purchase_order_item_id, product_id, quantity_received, unit_cost
    ) values (
      v_receipt_id, v_item_id, v_po_item.product_id, v_quantity, v_po_item.unit_cost
    );

    update public.purchase_order_items
       set received_quantity = received_quantity + v_quantity
     where id = v_item_id;

    insert into public.inventory_balances(product_id, warehouse_id, on_hand, reserved)
    values (v_po_item.product_id, p_warehouse_id, 0, 0)
    on conflict (product_id, warehouse_id) do nothing;

    select on_hand into v_old_on_hand
      from public.inventory_balances
     where product_id = v_po_item.product_id and warehouse_id = p_warehouse_id
     for update;

    update public.inventory_balances
       set on_hand = on_hand + v_quantity, updated_at = now()
     where product_id = v_po_item.product_id and warehouse_id = p_warehouse_id;

    if v_po_item.current_unit_cost is null or v_old_on_hand = 0 then
      v_new_cost := v_po_item.unit_cost;
    else
      v_new_cost := round(
        ((v_old_on_hand * v_po_item.current_unit_cost) + (v_quantity * v_po_item.unit_cost))
        / (v_old_on_hand + v_quantity), 4
      );
    end if;

    update public.products
       set current_unit_cost = v_new_cost, cost_currency = v_po.currency, updated_at = now()
     where id = v_po_item.product_id;

    insert into public.inventory_movements(
      product_id, warehouse_id, movement_type, quantity_delta,
      reference_type, reference_id, note, created_by, idempotency_key
    ) values (
      v_po_item.product_id, p_warehouse_id, 'receipt', v_quantity,
      'goods_receipt', v_receipt_id, trim(p_note), auth.uid(),
      p_idempotency_key || ':' || v_item_id::text
    );

    v_received_count := v_received_count + 1;
  end loop;

  if exists (
    select 1 from public.purchase_order_items
    where purchase_order_id = p_purchase_order_id
      and received_quantity < quantity_ordered
  ) then
    v_new_status := 'partially_received';
  else
    v_new_status := 'received';
  end if;

  update public.purchase_orders
     set status = v_new_status, updated_at = now()
   where id = p_purchase_order_id;

  insert into public.admin_audit_log(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'procurement.goods_receipt.post', 'goods_receipt', v_receipt_id,
    jsonb_build_object('purchase_order_id', p_purchase_order_id, 'warehouse_id', p_warehouse_id,
      'line_count', v_received_count, 'note', trim(p_note), 'new_order_status', v_new_status));

  return jsonb_build_object('ok', true, 'duplicate', false, 'receipt_id', v_receipt_id,
    'purchase_order_status', v_new_status, 'line_count', v_received_count);
end;
$$;

revoke all on function public.owner_create_purchase_order(uuid, text, date, text, text, jsonb) from public, anon;
grant execute on function public.owner_create_purchase_order(uuid, text, date, text, text, jsonb) to authenticated;

revoke all on function public.owner_receive_purchase_order(uuid, uuid, jsonb, text, text) from public, anon;
grant execute on function public.owner_receive_purchase_order(uuid, uuid, jsonb, text, text) to authenticated;
