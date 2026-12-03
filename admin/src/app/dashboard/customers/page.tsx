import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import AdminNav from "@/components/admin-nav";

export const dynamic = "force-dynamic";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const query = await searchParams;
  const lang = query.lang === "ru" ? "ru" : "en";
  const ru = lang === "ru";
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles").select("is_owner").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.is_owner) {
    return <main className="shell"><AdminNav lang={lang} active="customers" /><section className="panel">
      <h1>{ru ? "Доступ владельца не подтверждён" : "Owner access could not be verified"}</h1>
      <p className="muted">{profileError?.message || "Owner only"}</p>
    </section></main>;
  }

  const { data, error } = await supabase.from("customers")
    .select("id,display_name,preferred_language,notes,created_at,customer_contacts(id,channel_type,contact_value,verified,marketing_consent_at),orders(id,order_number,status,total,currency,created_at)")
    .order("created_at", { ascending: false }).limit(500);
  const customers = (data || []).map((customer: any) => ({
    ...customer, contacts: customer.customer_contacts || [], orders: customer.orders || []
  }));
  const orderCount = customers.reduce((sum: number, customer: any) => sum + customer.orders.length, 0);
  const withConsent = customers.reduce((sum: number, customer: any) =>
    sum + customer.contacts.filter((contact: any) => Boolean(contact.marketing_consent_at)).length, 0);
  const fmt = (value: string) => new Date(value).toLocaleDateString(ru ? "ru-RU" : "en-GB");

  return <main className="shell">
    <AdminNav lang={lang} active="customers" />
    <div className="page-heading"><div>
      <div className="eyebrow">{ru ? "CRM · КЛИЕНТСКАЯ БАЗА" : "CRM · CUSTOMER DATABASE"}</div>
      <h1>{ru ? "Клиенты" : "Customers"}</h1>
      <p className="muted">{ru ? "Контакты, история заказов, язык и согласия на маркетинговые сообщения." : "Customer contacts, order history, preferred language and marketing consent."}</p>
    </div></div>
    {error && <section className="panel data-warning" style={{ marginTop: 18 }}>
      <strong>{ru ? "Не удалось загрузить CRM" : "Could not load CRM data"}</strong>
      <p>{error.code || "DB"} — {error.message}</p>
    </section>}
    <section className="grid" style={{ marginTop: 20 }}>
      <Metric label={ru ? "Клиентов" : "Customers"} value={error ? "—" : customers.length} />
      <Metric label={ru ? "Заказов" : "Linked orders"} value={error ? "—" : orderCount} />
      <Metric label={ru ? "Контактов с согласием" : "Contacts with marketing consent"} value={error ? "—" : withConsent} />
    </section>
    <section className="panel table-wrap" style={{ marginTop: 20 }}>
      <table className="table"><thead><tr>
        <th>{ru ? "Клиент" : "Customer"}</th><th>{ru ? "Контакты" : "Contacts"}</th>
        <th>{ru ? "Язык" : "Language"}</th><th>{ru ? "Заказы" : "Orders"}</th>
        <th>{ru ? "Последний заказ" : "Last order"}</th><th>{ru ? "Добавлен" : "Added"}</th>
      </tr></thead><tbody>
        {customers.map((customer: any) => {
          const latest = [...customer.orders].sort((a: any, b: any) => +new Date(b.created_at) - +new Date(a.created_at))[0];
          return <tr key={customer.id}>
            <td><strong>{customer.display_name || (ru ? "Без имени" : "Unnamed customer")}</strong>
              {customer.notes && <div className="muted" style={{ maxWidth: 260, whiteSpace: "normal" }}>{customer.notes}</div>}</td>
            <td>{customer.contacts.length ? customer.contacts.map((contact: any) =>
              <div key={contact.id}><span className="pill">{contact.channel_type}</span> {contact.contact_value}
                {contact.marketing_consent_at && <span className="muted"> · {ru ? "согласие есть" : "consent recorded"}</span>}
              </div>) : "—"}</td>
            <td>{(customer.preferred_language || "—").toUpperCase()}</td>
            <td>{customer.orders.length}</td>
            <td>{latest ? <>#{latest.order_number} · {latest.status}<div className="muted">{Number(latest.total).toFixed(2)} {latest.currency}</div></> : "—"}</td>
            <td>{fmt(customer.created_at)}</td>
          </tr>;
        })}
        {error && <tr><td colSpan={6} className="muted">{error.message}</td></tr>}
        {!error && customers.length === 0 && <tr><td colSpan={6} className="muted">{ru ? "Клиентов пока нет." : "No customers have been recorded yet."}</td></tr>}
      </tbody></table>
    </section>
    <p className="notice">{ru ? "CRM пока работает в режиме просмотра. Изменение контактов и отправка маркетинговых сообщений будут доступны отдельными подтверждаемыми действиями." : "CRM is read-only in this release. Editing contacts and sending marketing messages will be added as separate, approval-controlled actions."}</p>
  </main>;
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return <div className="panel"><div className="muted metric-label">{label}</div><div className="metric">{typeof value === "number" ? value.toLocaleString() : value}</div></div>;
}
