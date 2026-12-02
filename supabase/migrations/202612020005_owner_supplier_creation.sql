-- Owner-only supplier creation. Requires 202612020004_inventory_transactions.sql for audit logging.
create or replace function public.owner_create_supplier(
  p_name text,
  p_country text default null,
  p_email text default null,
  p_contact text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from public.user_profiles p where p.id = auth.uid() and p.is_owner = true
  ) then
    raise exception 'owner_access_required' using errcode = '42501';
  end if;
  if p_name is null or length(trim(p_name)) < 2 or length(p_name) > 160 then
    raise exception 'supplier_name_required';
  end if;
  if p_email is not null and trim(p_email) <> '' and trim(p_email) !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$' then
    raise exception 'invalid_supplier_email';
  end if;

  insert into public.suppliers(name, country, email, contact)
  values (trim(p_name), nullif(trim(p_country), ''), nullif(trim(p_email), ''), nullif(trim(p_contact), ''))
  returning id into v_id;

  insert into public.admin_audit_log(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'supplier.create', 'supplier', v_id,
    jsonb_build_object('name', trim(p_name), 'country', nullif(trim(p_country), '')));

  return jsonb_build_object('ok', true, 'supplier_id', v_id);
end;
$$;
revoke all on function public.owner_create_supplier(text, text, text, text) from public, anon;
grant execute on function public.owner_create_supplier(text, text, text, text) to authenticated;
