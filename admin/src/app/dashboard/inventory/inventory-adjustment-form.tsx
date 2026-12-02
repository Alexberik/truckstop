"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Product = { id: string; sku: string; name: string };
type Warehouse = { id: string; name: string };

export default function InventoryAdjustmentForm({ products, warehouses, lang }: {
  products: Product[]; warehouses: Warehouse[]; lang: string;
}) {
  const ru = lang === "ru";
  const router = useRouter();
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? "");
  const [quantity, setQuantity] = useState("1");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(""); setError(false);
    try {
      const response = await fetch("/api/admin/inventory/adjust", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId, warehouseId, quantityDelta: Number(quantity), note,
          idempotencyKey: crypto.randomUUID()
        })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Request failed");
      setMessage(ru ? "Остаток обновлён, движение записано в журнал." : "Stock updated and movement recorded.");
      setNote(""); router.refresh();
    } catch (e) {
      setError(true); setMessage(e instanceof Error ? e.message : "Request failed");
    } finally { setBusy(false); }
  }

  return <section className="panel" style={{marginTop:20}}>
    <h2>{ru ? "Корректировка остатка" : "Adjust stock"}</h2>
    <p className="muted">{ru ? "Положительное число добавляет товар, отрицательное списывает. Нельзя уйти ниже резерва." : "Positive adds stock; negative removes it. Stock cannot fall below reserved quantity."}</p>
    {products.length === 0 || warehouses.length === 0 ? <p className="notice">{ru ? "Нет доступных товаров или складов. Проверьте миграцию." : "No products or warehouses available. Check the migration."}</p> : <form onSubmit={submit} className="adjustment-form">
      <label>{ru ? "Товар" : "Product"}<select className="input" value={productId} onChange={e=>setProductId(e.target.value)} required>{products.map(p=><option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}</select></label>
      <label>{ru ? "Склад" : "Warehouse"}<select className="input" value={warehouseId} onChange={e=>setWarehouseId(e.target.value)} required>{warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
      <label>{ru ? "Количество (+ / −)" : "Quantity (+ / −)"}<input className="input" type="number" step="1" min="-100000" max="100000" value={quantity} onChange={e=>setQuantity(e.target.value)} required /></label>
      <label>{ru ? "Причина / комментарий" : "Reason / note"}<input className="input" value={note} onChange={e=>setNote(e.target.value)} minLength={3} maxLength={500} placeholder={ru ? "Например: приёмка поставки" : "e.g. supplier delivery received"} required /></label>
      <button className="button" type="submit" disabled={busy}>{busy ? (ru ? "Сохраняю…" : "Saving…") : (ru ? "Сохранить корректировку" : "Save adjustment")}</button>
      {message && <p className={error ? "notice" : "success"} role="status">{message}</p>}
    </form>}
  </section>;
}
