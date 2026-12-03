-- CRM read access and a consistent owner audit trail.
-- The existing audit table is public.audit_logs (not admin_audit_log).
-- Replace the order RPC so status updates write to the canonical audit table.

grant select on public.order_status_history to authenticated;

create or replace function public.owner_update_order_status(
  p_order_id uuid,
  p_status text,
  p_payment_status text,
  p_note text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_note text := nullif(trim(p_note), '');
begin
  if auth.uid() is null or not exists (
    select 1 from public.user_profiles p where p.id = auth.uid() and p.is_owner = true
  ) then
    raise exception 'owner_access_required' using errcode = '42501';
  end if;

  if p_status not in ('new','confirmed','reserved','paid','processing','ready','shipped','delivered','cancelled','returned','refunded') then
    raise exception 'invalid_order_status';
  end if;
  if p_payment_status not in ('unpaid','pending','partially_paid','paid','refunded') then
    raise exception 'invalid_payment_status';
  end if;
  if p_note is not null and length(p_note) > 2000 then
    raise exception 'internal_note_too_long';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found' using errcode = 'P0002'; end if;

  update public.orders
  set status = p_status,
      payment_status = p_payment_status,
      internal_note = coalesce(v_note, internal_note),
      updated_at = now()
  where id = p_order_id;

  if v_order.status is distinct from p_status
     or v_order.payment_status is distinct from p_payment_status
     or v_note is not null then
    insert into public.order_status_history(
      order_id, old_status, new_status, old_payment_status, new_payment_status, note, changed_by
    ) values (
      p_order_id, v_order.status, p_status, v_order.payment_status, p_payment_status,
      v_note, auth.uid()
    );

    insert into public.audit_logs(actor_type, actor_id, action, entity_type, entity_id, before_data, after_data)
    values (
      'owner', auth.uid()::text, 'order.update', 'order', p_order_id::text,
      jsonb_build_object('status', v_order.status, 'payment_status', v_order.payment_status),
      jsonb_build_object('status', p_status, 'payment_status', p_payment_status, 'note', v_note)
    );
  end if;

  return jsonb_build_object('ok', true, 'order_id', p_order_id,
    'status', p_status, 'payment_status', p_payment_status);
end;
$$;

revoke all on function public.owner_update_order_status(uuid, text, text, text) from public, anon;
grant execute on function public.owner_update_order_status(uuid, text, text, text) to authenticated;
