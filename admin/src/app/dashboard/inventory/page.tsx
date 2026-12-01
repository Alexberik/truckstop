import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Balance = {
  on_hand: number;
  reserved: number;
  warehouse: { name: string; location: string | null } | null;
  product: { sku: string } | null;
};

export default async function InventoryPage() {
  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    return <main className="shell"><h1>Inventory control</h1><p className="muted">Supabase environment variables are not configured.</p><Link href="/dashboard">← Dashboard</Link></main>;
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("user_profiles")
    .select("is_owner").eq("id", user.id).maybeSingle();
  if (!profile?.is_owner) {
    return <main className="shell"><h1>Access not enabled</h1><p className="muted">This account does not have owner permissions.</p></main>;
  }

  const { data, error } = await supabase.from("inventory_balances")
    .select("on_hand,reserved,warehouse:warehouses(name,location),product:products(sku)")
    .order("updated_at", { ascending: false })
    .limit(1000);

  const balances = (data ?? []) as unknown as Balance[];
  const onHand = balances.reduce((sum, row) => sum + Number(row.on_hand || 0), 0);
  const reserved = balances.reduce((sum, row) => sum + Number(row.reserved || 0), 0);
  const available = onHand - reserved;

  return <main className="shell">
    <header className="topbar">
      <div><div className="eyebrow">Warehouse operations</div><div className="brand">TRUCK <span>STOP</span></div></div>
      <Link className="pill" href="/dashboard">← Dashboard</Link>
    </header>
    <h1 style={{fontFamily:"Space Grotesk",fontSize:30}}>Inventory control</h1>
    <p className="muted">Read-only warehouse balances · physical stock is never inferred from storefront labels.</p>
    {error ? <section className="panel" style={{marginTop:20}}><strong>Inventory is not available yet</strong><p className="muted">{error.message}</p><p className="muted">Apply the database migrations and configure the owner profile to load stock balances.</p></section> : <>
      <section className="grid" style={{marginTop:24}}>
        <Metric label="Units on hand" value={onHand}/>
        <Metric label="Reserved units" value={reserved}/>
        <Metric label="Available units" value={available}/>
        <Metric label="Warehouse SKU balances" value={balances.length}/>
      </section>
      <section className="panel" style={{marginTop:24,overflowX:"auto"}}>
        <table className="table">
          <thead><tr><th>SKU</th><th>Warehouse</th><th>Location</th><th>On hand</th><th>Reserved</th><th>Available</th></tr></thead>
          <tbody>
            {balances.map((row, index) => <tr key={index}>
              <td><strong>{row.product?.sku || "Unknown SKU"}</strong></td>
              <td>{row.warehouse?.name || "Unknown warehouse"}</td>
              <td>{row.warehouse?.location || "—"}</td>
              <td>{Number(row.on_hand)}</td>
              <td>{Number(row.reserved)}</td>
              <td>{Number(row.on_hand) - Number(row.reserved)}</td>
            </tr>)}
            {balances.length === 0 && <tr><td colSpan={6} className="muted">No warehouse balances recorded yet. Create a warehouse and post a verified opening-stock count before entering quantities.</td></tr>}
          </tbody>
        </table>
      </section>
    </>}
  </main>;
}

function Metric({label,value}:{label:string,value:number}) {
  return <div className="panel"><div className="muted" style={{fontSize:13}}>{label}</div><div className="metric">{value.toLocaleString()}</div></div>;
}
