-- Owner-only product field updates for the Truck Stop admin.
-- This does not grant access to anonymous users or service-role credentials.

grant update (sale_price, sale_currency, status, voltage, min_stock, public_visible)
on table public.products to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'products'
      and policyname = 'products_owner_update'
  ) then
    create policy products_owner_update
      on public.products
      for update
      to authenticated
      using (
        exists (
          select 1 from public.user_profiles up
          where up.id = auth.uid() and up.is_owner = true
        )
      )
      with check (
        exists (
          select 1 from public.user_profiles up
          where up.id = auth.uid() and up.is_owner = true
        )
      );
  end if;
end
$$;
