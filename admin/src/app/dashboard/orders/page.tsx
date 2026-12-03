import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import AdminNav from "@/components/admin-nav";
import OrdersManager from "./orders-manager";

export const dynamic = "force-dynamic";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const query = await searchParams;
  const lang = query.lang === "ru" ? "ru" : "en";
  const ru = lang === "ru";
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile, error: profileError } = await supabase.from("user_profiles")
    .select("is_owner").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.is_owner) {
    return <main className="shell"><AdminNav lang={lang} active="orders" /><section className="panel">
      <h1>{ru ? "Доступ владельца не подтверждён" : "Owner access could not be verified"}</h1>
      <p className="muted">{profileError?.message || "Owner only"}</p></section></main>;
  }

  const { data, error } = await supabase.from("orders")
    .select("id,order_number,status,payment_status,currency,subtotal,discount,delivery_fee,total,customer_note,internal_note,created_at,customers(display_name,customer_contacts(channel_type,contact_value)),order_items(id,sku_snapshot,name_snapshot,quantity,unit_price,line_total)")
    .order("created_at", { ascending: false }).limit(300);
  const orders = (data || []).map((order: any) => ({
    ...order,
    customer: Array.isArray(order.customers) ? order.customers[0] : order.customers,
    items: order.order_items || []
  }));

  const totals = {
    all: orders.length,
    open: orders.filter((order: any) => !["delivered", "cancelled", "returned", "refunded"].includes(order.status)).length,
    paid: orders.filter((order: any) => order.payment_status === "paid").length
  };

  return <main className="shell">
    <AdminNav lang={lang} active="orders" />
    <div className="page-heading"><div>
      <div className="eyebrow">{ru ? "ОПЕРАЦИИ МАГАЗИНА" : "STORE OPERATIONS"}</div>
      <h1>{ru ? "Заказы клиентов" : "Customer orders"}</h1>
      <p className="muted">{ru ? "Заказы, статусы обработки и оплаты, состав и заметки." : "Customer orders, fulfilment and payment status, line items and notes."}</p>
    </div></div>
    {error && <section className="panel data-warning" style={{ marginTop: 18 }}>
      <strong>{ru ? "Не удалось загрузить заказы" : "Could not load orders"}</strong>
      <p>{error.code || "DB"} — {error.message}</p>
    </section>}
    <section className="grid" style={{ marginTop: 20 }}>
      <Metric label={ru ? "Всего заказов" : "All orders"} value={error ? "—" : totals.all} />
      <Metric label={ru ? "В работе" : "Open orders"} value={error ? "—" : totals.open} />
      <Metric label={ru ? "Оплачено" : "Paid"} value={error ? "—" : totals.paid} />
    </section>
    {!error && <OrdersManager orders={orders} lang={lang} />}
  </main>;
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return <div className="panel"><div className="muted metric-label">{label}</div>
    <div className="metric">{typeof value === "number" ? value.toLocaleString() : value}</div></div>;
}
