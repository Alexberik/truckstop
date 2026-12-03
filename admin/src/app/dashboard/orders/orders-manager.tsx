"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type OrderItem = { id: string; sku_snapshot: string; name_snapshot: string; quantity: number; unit_price: number | string; line_total: number | string };
type Order = {
  id: string; order_number: number; status: string; payment_status: string; currency: string;
  subtotal: number | string; discount: number | string; delivery_fee: number | string; total: number | string;
  customer_note: string | null; internal_note: string | null; created_at: string;
  customer: { display_name: string | null; customer_contacts: { channel_type: string; contact_value: string }[] | null } | null;
  items: OrderItem[];
};

const orderStatuses = ["new", "confirmed", "reserved", "paid", "processing", "ready", "shipped", "delivered", "cancelled", "returned", "refunded"];
const paymentStatuses = ["unpaid", "pending", "partially_paid", "paid", "refunded"];

export default function OrdersManager({ orders, lang }: { orders: Order[]; lang: string }) {
  const ru = lang === "ru";
  const t = (en: string, ruText: string) => ru ? ruText : en;
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const filtered = useMemo(() => orders.filter(order => {
    const contact = order.customer?.customer_contacts?.map(item => item.contact_value).join(" ") || "";
    const text = [String(order.order_number), order.customer?.display_name || "", contact,
      ...order.items.map(item => item.sku_snapshot + " " + item.name_snapshot)].join(" ").toLowerCase();
    return text.includes(query.trim().toLowerCase()) && (statusFilter === "all" || order.status === statusFilter);
  }), [orders, query, statusFilter]);

  return <section style={{ marginTop: 20 }}>
    <div className="filters">
      <input className="input search" value={query} onChange={event => setQuery(event.target.value)}
        placeholder={t("Search order, customer, phone or SKU…", "Поиск заказа, клиента, телефона или SKU…")} />
      <select className="input filter-select" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
        <option value="all">{t("All statuses", "Все статусы")}</option>
        {orderStatuses.map(status => <option key={status} value={status}>{statusLabel(status, ru)}</option>)}
      </select>
      <span className="pill">{filtered.length} / {orders.length} {t("orders", "заказов")}</span>
    </div>
    {filtered.length === 0 ? <section className="panel muted">{t("No matching orders.", "Подходящих заказов нет.")}</section> :
      <div className="order-list">{filtered.map(order => <OrderCard key={order.id} order={order} lang={lang} />)}</div>}
  </section>;
}

function OrderCard({ order, lang }: { order: Order; lang: string }) {
  const ru = lang === "ru";
  const t = (en: string, ruText: string) => ru ? ruText : en;
  const router = useRouter();
  const [status, setStatus] = useState(order.status);
  const [paymentStatus, setPaymentStatus] = useState(order.payment_status);
  const [note, setNote] = useState(order.internal_note || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const customerName = order.customer?.display_name || t("Customer", "Клиент");
  const contacts = order.customer?.customer_contacts || [];
  const contact = contacts.find(item => item.channel_type === "whatsapp")?.contact_value || contacts[0]?.contact_value || "—";
  const money = (value: number | string) => Number(value || 0).toFixed(2) + " " + order.currency;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(""); setFailed(false);
    try {
      const response = await fetch("/api/admin/orders/" + encodeURIComponent(order.id), {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, paymentStatus, note })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || t("Could not update order.", "Не удалось обновить заказ."));
      setMessage(t("Order updated.", "Заказ обновлён."));
      router.refresh();
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : t("Request failed.", "Ошибка запроса."));
    } finally { setBusy(false); }
  }

  return <article className="panel order-card">
    <div className="order-card-head">
      <div><div className="eyebrow">#{order.order_number} · {new Date(order.created_at).toLocaleString(ru ? "ru-RU" : "en-GB")}</div>
        <h3>{customerName}</h3><p className="muted">{contact}</p></div>
      <div className="order-card-total"><strong>{money(order.total)}</strong><span className="pill">{statusLabel(order.status, ru)}</span></div>
    </div>
    <details className="order-details">
      <summary>{t("Order details and status management", "Состав заказа и управление статусом")}</summary>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>SKU</th><th>{t("Product", "Товар")}</th><th>{t("Qty", "Кол-во")}</th><th>{t("Unit price", "Цена")}</th><th>{t("Line total", "Сумма")}</th></tr></thead>
        <tbody>{order.items.map(item => <tr key={item.id}><td>{item.sku_snapshot}</td><td>{item.name_snapshot}</td><td>{item.quantity}</td><td>{money(item.unit_price)}</td><td>{money(item.line_total)}</td></tr>)}
          {order.items.length === 0 && <tr><td colSpan={5} className="muted">{t("No line items recorded.", "Позиции заказа не записаны.")}</td></tr>}</tbody>
      </table></div>
      <div className="order-summary">
        <span>{t("Subtotal", "Подытог")}: <strong>{money(order.subtotal)}</strong></span>
        <span>{t("Discount", "Скидка")}: <strong>{money(order.discount)}</strong></span>
        <span>{t("Delivery", "Доставка")}: <strong>{money(order.delivery_fee)}</strong></span>
        <span>{t("Total", "Итого")}: <strong>{money(order.total)}</strong></span>
      </div>
      {order.customer_note && <p className="muted">{t("Customer note", "Комментарий клиента")}: {order.customer_note}</p>}
      <form className="order-update-form" onSubmit={save}>
        <label>{t("Order status", "Статус заказа")}<select className="input" value={status} onChange={event => setStatus(event.target.value)}>
          {orderStatuses.map(value => <option key={value} value={value}>{statusLabel(value, ru)}</option>)}
        </select></label>
        <label>{t("Payment status", "Статус оплаты")}<select className="input" value={paymentStatus} onChange={event => setPaymentStatus(event.target.value)}>
          {paymentStatuses.map(value => <option key={value} value={value}>{paymentLabel(value, ru)}</option>)}
        </select></label>
        <label className="order-note">{t("Internal note", "Внутренний комментарий")}<input className="input" value={note} onChange={event => setNote(event.target.value)} maxLength={2000} /></label>
        <button className="button" disabled={busy}>{busy ? t("Saving…", "Сохранение…") : t("Save changes", "Сохранить")}</button>
      </form>
      {message && <p className={failed ? "notice" : "success"} role="status">{message}</p>}
    </details>
  </article>;
}

function statusLabel(status: string, ru: boolean) {
  const labels: Record<string, [string, string]> = {
    new: ["New", "Новый"], confirmed: ["Confirmed", "Подтверждён"], reserved: ["Reserved", "Зарезервирован"],
    paid: ["Paid", "Оплачен"], processing: ["Processing", "В обработке"], ready: ["Ready", "Готов"],
    shipped: ["Shipped", "Отправлен"], delivered: ["Delivered", "Доставлен"], cancelled: ["Cancelled", "Отменён"],
    returned: ["Returned", "Возвращён"], refunded: ["Refunded", "Возврат средств"]
  };
  return (labels[status] || [status, status])[ru ? 1 : 0];
}
function paymentLabel(status: string, ru: boolean) {
  const labels: Record<string, [string, string]> = {
    unpaid: ["Unpaid", "Не оплачен"], pending: ["Pending", "Ожидает оплаты"],
    partially_paid: ["Partially paid", "Частично оплачен"], paid: ["Paid", "Оплачен"], refunded: ["Refunded", "Возврат"]
  };
  return (labels[status] || [status, status])[ru ? 1 : 0];
}
