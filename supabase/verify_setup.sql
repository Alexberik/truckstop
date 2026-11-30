-- Truck Stop setup verification (READ ONLY)
-- Run this after migrations 001, 002, 003 and owner profile setup.
-- It does not modify any data.

select jsonb_pretty(
  jsonb_build_object(
    'core_tables_present',
      (select count(*) = 30
       from information_schema.tables
       where table_schema = 'public'
         and table_name = any (array[
           'user_profiles','categories','products','product_translations','brands',
           'product_compatibility','product_images','warehouses','inventory_balances',
           'customers','customer_contacts','channels','conversations','messages',
           'orders','order_items','stock_reservations','inventory_movements','suppliers',
           'purchase_orders','purchase_order_items','goods_receipts','goods_receipt_items',
           'landed_costs','price_history','exchange_rates','payments','ai_agents',
           'ai_action_proposals','audit_logs'
         ])),
    'core_tables_found',
      (select count(*)
       from information_schema.tables
       where table_schema = 'public'
         and table_name = any (array[
           'user_profiles','categories','products','product_translations','brands',
           'product_compatibility','product_images','warehouses','inventory_balances',
           'customers','customer_contacts','channels','conversations','messages',
           'orders','order_items','stock_reservations','inventory_movements','suppliers',
           'purchase_orders','purchase_order_items','goods_receipts','goods_receipt_items',
           'landed_costs','price_history','exchange_rates','payments','ai_agents',
           'ai_action_proposals','audit_logs'
         ])),
    'owner_profile_count',
      (select count(*) from public.user_profiles where is_owner = true),
    'owner_read_policy_count',
      (select count(*) from pg_policies
       where schemaname = 'public' and policyname = 'owner_read'),
    'inventory_rpc_functions_present',
      (select count(*) = 2
       from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public'
         and p.proname = any (array['post_inventory_adjustment','reserve_order_stock'])),
    'inventory_operation_key_columns_present',
      (select count(*) = 2
       from information_schema.columns
       where table_schema = 'public'
         and column_name = 'operation_key'
         and table_name = any (array['inventory_movements','stock_reservations']))
  )
) as truck_stop_setup_check;
