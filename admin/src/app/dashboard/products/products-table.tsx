"use client";

import { useMemo, useState } from "react";

type Product = {
  id: string;
  sku: string;
  status: string | null;
  sale_price: number | string | null;
  sale_currency: string | null;
  min_stock: number | null;
  voltage: string | null;
  public_visible: boolean | null;
  product_translations: { language: string; name: string | null }[] | null;
};

export default function ProductsTable({ products }: { products: Product[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [visibility, setVisibility] = useState("all");
  const filtered = useMemo(() => products.filter((p) => {
    const title = (p.product_translations || []).map((t) => t.name || "").join(" ");
    const matchesQuery = [p.sku, title, p.voltage || ""].join(" ").toLowerCase().includes(query.trim().toLowerCase());
    const matchesStatus = status === "all" || (p.status || "unknown") === status;
    const matchesVisibility = visibility === "all" || (visibility === "visible" ? p.public_visible : !p.public_visible);
    return matchesQuery && matchesStatus && matchesVisibility;
  }), [products, query, status, visibility]);
  const statuses = Array.from(new Set(products.map((p) => p.status || "unknown"))).sort();

  return <>
    <div className="filters">
      <input className="input search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search SKU, product name or voltage…" aria-label="Search products" />
      <select className="input filter-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
        <option value="all">All statuses</option>
        {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      <select className="input filter-select" value={visibility} onChange={(e) => setVisibility(e.target.value)} aria-label="Filter by storefront visibility">
        <option value="all">All storefront states</option><option value="visible">Visible</option><option value="hidden">Hidden</option>
      </select>
      <span className="pill">{filtered.length} / {products.length} products</span>
    </div>
    <div style={{overflowX:"auto"}}>
      <table className="table"><thead><tr><th>SKU</th><th>Product</th><th>Status</th><th>Price</th><th>Voltage</th><th>Min. stock</th><th>Storefront</th></tr></thead><tbody>
        {filtered.map((p) => {
          const names = p.product_translations || [];
          const title = names.find((x) => x.language === "en")?.name || names.find((x) => x.language === "ru")?.name || names[0]?.name || "Name not translated";
          return <tr key={p.id}>
            <td style={{fontWeight:700,whiteSpace:"nowrap"}}>{p.sku}</td><td>{title}<div className="muted" style={{fontSize:11}}>{names.map((x) => x.language.toUpperCase()).join(" · ")}</div></td>
            <td><span className="pill">{p.status || "—"}</span></td>
            <td style={{whiteSpace:"nowrap"}}>{p.sale_price == null ? "—" : Number(p.sale_price).toFixed(2)} {p.sale_currency || "GEL"}</td>
            <td>{p.voltage || "—"}</td><td>{p.min_stock ?? "—"}</td><td>{p.public_visible ? <span style={{color:"#8bd6a8"}}>Visible</span> : <span className="muted">Hidden</span>}</td>
          </tr>;
        })}
        {filtered.length === 0 && <tr><td colSpan={7} className="muted">No products match these filters.</td></tr>}
      </tbody></table>
    </div>
  </>;
}