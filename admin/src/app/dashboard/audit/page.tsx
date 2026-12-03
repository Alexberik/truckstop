import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import AdminNav from "@/components/admin-nav";

export const dynamic = "force-dynamic";

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const query = await searchParams;
  const lang = query.lang === "ru" ? "ru" : "en";
  const ru = lang === "ru";
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile, error: profileError } = await supabase
    .from("user_profiles").select("is_owner").eq("id", user.id).maybeSingle();

  if (profileError || !profile?.is_owner) {
    return <main className="shell"><AdminNav lang={lang} active="audit" /><section className="panel">
      <h1>{ru ? "Доступ владельца не подтверждён" : "Owner access could not be verified"}</h1>
      <p className="muted">{profileError?.message || "Owner only"}</p>
    </section></main>;
  }

  const [logsResult, historyResult] = await Promise.all([
    supabase.from("audit_logs")
      .select("id,actor_type,actor_id,action,entity_type,entity_id,before_data,after_data,request_id,created_at")
      .order("created_at", { ascending: false }).limit(150),
    supabase.from("order_status_history")
      .select("id,order_id,old_status,new_status,old_payment_status,new_payment_status,note,changed_by,created_at")
      .order("created_at", { ascending: false }).limit(100)
  ]);
  const logs = logsResult.data || [];
  const history = historyResult.data || [];
  const fmt = (value: string) => new Date(value).toLocaleString(ru ? "ru-RU" : "en-GB");

  return <main className="shell">
    <AdminNav lang={lang} active="audit" />
    <div className="page-heading"><div>
      <div className="eyebrow">{ru ? "БЕЗОПАСНОСТЬ И КОНТРОЛЬ" : "SECURITY & ACCOUNTABILITY"}</div>
      <h1>{ru ? "Журнал действий" : "Audit log"}</h1>
      <p className="muted">{ru ? "История изменений склада, заказов и системных операций." : "History of inventory, order and system operations."}</p>
    </div></div>
    {(logsResult.error || historyResult.error) && <section className="panel data-warning" style={{ marginTop: 18 }}>
      <strong>{ru ? "Часть журнала недоступна" : "Some audit records could not be loaded"}</strong>
      <p>{logsResult.error?.message || historyResult.error?.message}</p>
    </section>}
    <section className="grid" style={{ marginTop: 20 }}>
      <Metric label={ru ? "Записей аудита" : "Audit events"} value={logsResult.error ? "—" : logs.length} />
      <Metric label={ru ? "Изменений заказов" : "Order status changes"} value={historyResult.error ? "—" : history.length} />
      <Metric label={ru ? "Показано записей" : "Records shown"} value="up to 250" />
    </section>
    <h2 className="section-title">{ru ? "Операционные события" : "Operational events"}</h2>
    <section className="panel table-wrap"><table className="table"><thead><tr>
      <th>{ru ? "Дата" : "Date"}</th><th>{ru ? "Кто" : "Actor"}</th><th>{ru ? "Действие" : "Action"}</th>
      <th>{ru ? "Объект" : "Entity"}</th><th>{ru ? "Детали" : "Details"}</th>
    </tr></thead><tbody>
      {logs.map((item: any) => <tr key={item.id}>
        <td>{fmt(item.created_at)}</td><td>{item.actor_type}<div className="muted">{item.actor_id || "—"}</div></td>
        <td><strong>{item.action}</strong></td><td>{item.entity_type}<div className="muted">{item.entity_id || "—"}</div></td>
        <td><details><summary>{ru ? "Показать JSON" : "View JSON"}</summary>
          <pre style={{ whiteSpace: "pre-wrap", maxWidth: 460, overflowWrap: "anywhere" }}>{JSON.stringify({ before: item.before_data, after: item.after_data, request_id: item.request_id }, null, 2)}</pre>
        </details></td>
      </tr>)}
      {logsResult.error && <tr><td colSpan={5} className="muted">{logsResult.error.message}</td></tr>}
      {!logsResult.error && logs.length === 0 && <tr><td colSpan={5} className="muted">{ru ? "Операционных событий пока нет." : "No operational events recorded yet."}</td></tr>}
    </tbody></table></section>
    <h2 className="section-title">{ru ? "История статусов заказов" : "Order status history"}</h2>
    <section className="panel table-wrap"><table className="table"><thead><tr>
      <th>{ru ? "Дата" : "Date"}</th><th>{ru ? "Заказ ID" : "Order ID"}</th>
      <th>{ru ? "Статус" : "Status"}</th><th>{ru ? "Оплата" : "Payment"}</th><th>{ru ? "Комментарий" : "Note"}</th><th>{ru ? "Кто изменил" : "Changed by"}</th>
    </tr></thead><tbody>
      {history.map((item: any) => <tr key={item.id}>
        <td>{fmt(item.created_at)}</td><td><code>{item.order_id}</code></td>
        <td>{item.old_status} → <strong>{item.new_status}</strong></td>
        <td>{item.old_payment_status} → <strong>{item.new_payment_status}</strong></td>
        <td>{item.note || "—"}</td><td><code>{item.changed_by}</code></td>
      </tr>)}
      {historyResult.error && <tr><td colSpan={6} className="muted">{historyResult.error.message}</td></tr>}
      {!historyResult.error && history.length === 0 && <tr><td colSpan={6} className="muted">{ru ? "Истории изменений заказов пока нет." : "No order status changes recorded yet."}</td></tr>}
    </tbody></table></section>
    <p className="notice">{ru ? "Журнал доступен только владельцу и работает в режиме просмотра. Записи не редактируются из интерфейса." : "The audit log is owner-only and read-only. Records cannot be edited from the admin interface."}</p>
  </main>;
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return <div className="panel"><div className="muted metric-label">{label}</div><div className="metric">{typeof value === "number" ? value.toLocaleString() : value}</div></div>;
}
