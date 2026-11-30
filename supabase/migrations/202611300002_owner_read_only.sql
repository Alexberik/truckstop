-- Truck Stop AI Business OS
-- Tighten browser access: authenticated owner sessions are read-only.
-- All operational writes must go through authenticated server routes using
-- the server-only service-role key, with validation, transactions and audit logs.
-- The service-role key bypasses RLS and must never be shipped to a browser.

do $$
declare
  t text;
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
    execute format('drop policy if exists owner_all on public.%I', t);
    execute format(
      'create policy owner_read on public.%I for select to authenticated using (public.is_owner())',
      t
    );
  end loop;
end $$;

-- audit_logs is intentionally read-only for browser-authenticated users.
-- Writes are performed by trusted server code after verifying the owner session.
