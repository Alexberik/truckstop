import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import AdminNav from "@/components/admin-nav";
import InventoryAdjustmentForm from "./inventory-adjustment-form";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ lang?: string }> };

export default async function InventoryPage({ searchParams }: Props) {
  const query = await searchParams;
  const lang = query.lang === "ru" ? "ru" : "en";
  const ru = lang === "ru";
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles").select("is_owner").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.is_owner) {
    return <main className="shell"><AdminNav lang={lang} active="inventory" />
      <section className="panel"><h1>{ru ? "Доступ владельца не подтверждён" : "Owner access could not be verified"}</h1>
        <p className="muted">{profileError?.message || "Owner only"}</p></section></main>;
  }

  const [balances, movements, productsResult, warehousesResult] = await Promise.all([
    supabase.from("inventory_balances")
      .select("product_id,warehouse_id,on_hand,reserved,products(sku,product_translations(language,name)),warehouses(name)")
      .order("updated_at", { ascending: false }).limit(500),
    supabase.from("inventory_movements")
      .select("id,movement_type,quantity_delta,note,created_at,products(sku,product_translations(language,name)),warehouses(name)")
      .order("created_at", { ascending: false }).limit(50),
    supabase.from("products").select("id,sku,product_translations(language,name)").order("sku").limit(500),
    supabase.from("warehouses").select("id,name").order("name")
  ]);

  const errors = [balances.error, movements.error, productsResult.error, warehousesResult.error].filter(Boolean);
  const rows = balances.data || [];
  const totalOnHand = rows.reduce((sum: number, row: any) => sum + Number(row.on_hand || 0), 0);
  const totalReserved = rows.reduce((sum: number, row: any) => sum + Number(row.reserved || 0), 0);
  const products = (productsResult.data || []).map((product: any) => ({
    id: product.id,
    sku: product.sku,
    name: product.product_translations?.find((item: any) => item.language === lang)?.name
      || product.product_translations?.find((item: any) => item.language === "en")?.name
      || product.sku
  }));
  const warehouses = warehousesResult.data || [];
  const fmt = (value: string) => new Date(value).toLocaleString(ru ? "ru-RU" : "en-GB");

  return <main className="shell">
    <AdminNav lang={lang} active="inventory" />
    <div className="page-heading"><div>
      <div className="eyebrow">{ru ? "УПРАВЛЕНИЕ СКЛАДОМ" : "WAREHOUSE MANAGEMENT"}</div>
      <h1>{ru ? "Склад и остатки" : "Inventory control"}</h1>
      <p className="muted">{ru ? "Фактические остатки, резервы, корректировки и история движений." : "On-hand stock, reservations, adjustments and movement history."}</p>
    </div></div>

    {errors.length > 0 && <section className="panel data-warning" style={{ marginTop: 18 }}>
      <strong>{ru ? "Не все складские данные загружены" : "Some inventory data could not be loaded"}</strong>
      <ul>{errors.map((error: any, index: number) => <li key={index}>{error.code || "DB"} — {error.message}</li>)}</ul>
    </section>}

    <section className="grid" style={{ marginTop: 20 }}>
      <Metric label={ru ? "Строк остатков" : "Balance rows"} value={balances.error ? "—" : rows.length} />
      <Metric label={ru ? "На руках" : "On hand"} value={balances.error ? "—" : totalOnHand} />
      <Metric label={ru ? "В резерве" : "Reserved"} value={balances.error ? "—" : totalReserved} />
      <Metric label={ru ? "Доступно" : "Available"} value={balances.error ? "—" : totalOnHand - totalReserved} />
    </section>

    {!productsResult.error && !warehousesResult.error && <InventoryAdjustmentForm products={products} warehouses={warehouses} lang={lang} />}

    <h2 className="section-title">{ru ? "Остатки по товарам" : "Stock by product"}</h2>
    <section className="panel table-wrap"><table className="table">
      <thead><tr><th>SKU</th><th>{ru ? "Товар" : "Product"}</th><th>{ru ? "Склад" : "Warehouse"}</th>
        <th>{ru ? "На руках" : "On hand"}</th><th>{ru ? "Резерв" : "Reserved"}</th><th>{ru ? "Доступно" : "Available"}</th></tr></thead>
      <tbody>{rows.map((row: any) => <tr key={row.product_id + row.warehouse_id}>
        <td>{row.products?.sku || "—"}</td>
        <td>{row.products?.product_translations?.find((item: any) => item.language === lang)?.name
          || row.products?.product_translations?.[0]?.name || "—"}</td>
        <td>{row.warehouses?.name || "—"}</td><td>{row.on_hand}</td><td>{row.reserved}</td><td>{Number(row.on_hand) - Number(row.reserved)}</td>
      </tr>)}
      {balances.error && <tr><td colSpan={6} className="muted">{balances.error.message}</td></tr>}
      {!balances.error && rows.length === 0 && <tr><td colSpan={6} className="muted">{ru ? "Остатков пока нет. Добавьте начальное количество через корректировку." : "No stock balances yet. Add opening quantities using the adjustment form."}</td></tr>}
      </tbody></table></section>

    <h2 className="section-title">{ru ? "Последние складские движения" : "Recent stock movements"}</h2>
    <section className="panel table-wrap"><table className="table">
      <thead><tr><th>{ru ? "Дата" : "Date"}</th><th>SKU</th><th>{ru ? "Товар" : "Product"}</th>
        <th>{ru ? "Склад" : "Warehouse"}</th><th>{ru ? "Тип" : "Type"}</th><th>{ru ? "Изменение" : "Change"}</th><th>{ru ? "Причина" : "Reason"}</th></tr></thead>
      <tbody>{(movements.data || []).map((item: any) => <tr key={item.id}>
        <td>{fmt(item.created_at)}</td><td>{item.products?.sku || "—"}</td>
        <td>{item.products?.product_translations?.find((translation: any) => translation.language === lang)?.name || item.products?.product_translations?.[0]?.name || "—"}</td>
        <td>{item.warehouses?.name || "—"}</td><td>{item.movement_type}</td>
        <td style={{ fontWeight: 700 }}>{Number(item.quantity_delta) > 0 ? "+" : ""}{item.quantity_delta}</td><td>{item.note || "—"}</td>
      </tr>)}
      {movements.error && <tr><td colSpan={7} className="muted">{movements.error.message}</td></tr>}
      {!movements.error && (movements.data || []).length === 0 && <tr><td colSpan={7} className="muted">{ru ? "Движений пока нет." : "No stock movements yet."}</td></tr>}
      </tbody></table></section>
  </main>;
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return <div className="panel"><div className="muted metric-label">{label}</div>
    <div className="metric">{typeof value === "number" ? value.toLocaleString() : value}</div></div>;
}
