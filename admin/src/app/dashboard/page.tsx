import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import AdminNav from "@/components/admin-nav";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ lang?: string }> };

export default async function DashboardPage({ searchParams }: Props) {
  const { lang: requestedLang } = await searchParams;
  const lang = requestedLang === "ru" ? "ru" : "en";
  const ru = lang === "ru";
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles").select("display_name,is_owner").eq("id", user.id).maybeSingle();

  if (profileError || !profile?.is_owner) {
    return <main className="shell">
      <AdminNav lang={lang} active="overview" />
      <section className="panel">
        <h1>{ru ? "Не удалось подтвердить доступ владельца" : "Could not verify owner access"}</h1>
        <p className="muted">{profileError?.message || (ru ? "Для этой учётной записи не найден профиль владельца." : "No owner profile was found for this account.")}</p>
        <a className="pill" href="/api/auth/diagnostics">Diagnostics</a>
      </section>
    </main>;
  }

  const [products, activeProducts, orders, approvals, conversations, suppliers, recentOrders] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase.from("ai_action_proposals").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("conversations").select("id", { count: "exact", head: true }).neq("status", "closed"),
    supabase.from("suppliers").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("order_number,status,total,currency,created_at").order("created_at", { ascending: false }).limit(6)
  ]);

  const errors = [
    products.error && `Products: ${products.error.message}`,
    activeProducts.error && `Active products: ${activeProducts.error.message}`,
    orders.error && `Orders: ${orders.error.message}`,
    approvals.error && `AI approvals: ${approvals.error.message}`,
    conversations.error && `Conversations: ${conversations.error.message}`,
    suppliers.error && `Suppliers: ${suppliers.error.message}`,
    recentOrders.error && `Recent orders: ${recentOrders.error.message}`
  ].filter(Boolean) as string[];

  const metrics = [
    [ru ? "Всего товаров" : "Products in catalog", products],
    [ru ? "Активных товаров" : "Active products", activeProducts],
    [ru ? "Заказов" : "Orders recorded", orders],
    [ru ? "Ожидают подтверждения AI" : "AI approvals pending", approvals],
    [ru ? "Открытых диалогов" : "Open conversations", conversations],
    [ru ? "Поставщиков" : "Suppliers", suppliers]
  ] as const;

  const modules = [
    ["/dashboard/orders", ru ? "Заказы клиентов" : "Customer orders", ru ? "Обработка заказов и статусы оплаты" : "Order fulfilment and payment status"],
    ["/dashboard/customers", ru ? "CRM клиентов" : "Customer CRM", ru ? "Контакты, история заказов и согласия" : "Contacts, order history and consent records"],
    ["/dashboard/audit", ru ? "Журнал действий" : "Audit log", ru ? "Контроль изменений и действий системы" : "Traceable changes and system activity"],
    ["/dashboard/ai", ru ? "Подтверждение AI" : "AI approvals", ru ? "Очередь решений владельца по действиям AI" : "Owner review queue for AI-proposed actions"],
    ["/dashboard/products", ru ? "Каталог товаров" : "Product catalog", ru ? "67 карточек, цены, статусы и видимость на витрине" : "Products, prices, status and storefront visibility"],
    ["/dashboard/inventory", ru ? "Склад и остатки" : "Inventory control", ru ? "Остатки, резервы и движения" : "Stock balances, reservations and movements"],
    ["/dashboard/inbox", ru ? "Сообщения клиентов" : "Customer inbox", ru ? "Входящие диалоги и история сообщений" : "Customer conversations and message history"],
    ["/dashboard/procurement", ru ? "Закупки и цены" : "Procurement & pricing", ru ? "Поставщики, закупки и себестоимость" : "Suppliers, purchase orders and unit costs"],
    ["/dashboard/vehicles", ru ? "Грузовики и трейлеры" : "Trucks & trailers", ru ? "Каталог и объявления о продаже в Грузии" : "Model directory and Georgia vehicle listings"],
    ["/dashboard/jobs", ru ? "Вакансии" : "Jobs", ru ? "Вакансии по транспорту, складу и логистике" : "Transport, warehouse and logistics vacancies"],
    ["/dashboard/hub", ru ? "Материалы Hub" : "Hub content", ru ? "Статьи и инструкции для водителей" : "Driver articles and guides"],
    ["/dashboard/models", ru ? "Модели техники" : "Vehicle models", ru ? "Фотографии и характеристики моделей" : "Model photos and verified specifications"]
  ];

  return <main className="shell">
    <AdminNav lang={lang} active="overview" />
    <div className="page-heading">
      <div>
        <div className="eyebrow">{ru ? "ПАНЕЛЬ ВЛАДЕЛЬЦА" : "OWNER CONTROL CENTER"}</div>
        <h1>{ru ? "Обзор бизнеса" : "Business overview"}</h1>
        <p className="muted">{ru ? `Добро пожаловать, ${profile.display_name || "владелец"}. Основные показатели и рабочие разделы магазина.` : `Welcome, ${profile.display_name || "Owner"}. Store performance and operational workspaces.`}</p>
      </div>
      <span className="pill">{ru ? "Доступ владельца" : "Owner access"}</span>
    </div>

    {errors.length > 0 && <section className="panel data-warning" style={{ marginTop: 20 }}>
      <strong>{ru ? "Некоторые данные не удалось загрузить" : "Some dashboard data could not be loaded"}</strong>
      <p className="muted">{ru ? "Ошибка запроса не маскируется нулевым значением. Проверьте доступы Supabase." : "Query errors are shown instead of being silently treated as zero. Check Supabase access."}</p>
      <ul>{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>
    </section>}

    <h2 className="section-title">{ru ? "Ключевые показатели" : "Key metrics"}</h2>
    <section className="grid">
      {metrics.map(([label, result]) => <Metric key={label} label={label} value={result.error ? (ru ? "Ошибка" : "Error") : result.count ?? 0} />)}
    </section>

    <h2 className="section-title">{ru ? "Рабочие разделы" : "Operations"}</h2>
    <section className="grid module-grid">
      {modules.map(([href, title, description]) => <a className="panel module-card" href={href + "?lang=" + lang} key={href}>
        <strong>{title}</strong><p className="muted">{description}</p>
        <span className="module-link">{ru ? "Открыть раздел" : "Open module"} →</span>
      </a>)}
    </section>

    <h2 className="section-title">{ru ? "Последние заказы" : "Recent orders"}</h2>
    <section className="panel table-wrap">
      <table className="table"><thead><tr>
        <th>{ru ? "Заказ" : "Order"}</th><th>{ru ? "Статус" : "Status"}</th>
        <th>{ru ? "Сумма" : "Total"}</th><th>{ru ? "Создан" : "Created"}</th>
      </tr></thead><tbody>
        {(recentOrders.data ?? []).map((order: any) => <tr key={order.order_number}>
          <td>#{order.order_number}</td><td><span className="pill">{order.status}</span></td>
          <td>{Number(order.total).toFixed(2)} {order.currency}</td>
          <td>{new Date(order.created_at).toLocaleString(ru ? "ru-RU" : "en-GB")}</td>
        </tr>)}
        {recentOrders.error && <tr><td colSpan={4} className="muted">{ru ? "Ошибка загрузки заказов" : "Could not load orders"}: {recentOrders.error.message}</td></tr>}
        {!recentOrders.error && (recentOrders.data ?? []).length === 0 && <tr><td colSpan={4} className="muted">{ru ? "Заказов пока нет." : "No orders have been recorded yet."}</td></tr>}
      </tbody></table>
    </section>

    <form action="/api/auth/signout" method="post" style={{ marginTop: 24 }}>
      <button className="button" type="submit">{ru ? "Выйти из аккаунта" : "Sign out"}</button>
    </form>
  </main>;
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return <div className="panel"><div className="muted metric-label">{label}</div><div className="metric">{typeof value === "number" ? value.toLocaleString() : value}</div></div>;
}
