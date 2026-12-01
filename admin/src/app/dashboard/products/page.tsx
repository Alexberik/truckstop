import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Product = {
  id: string;
  sku: string;
  status: string;
  sale_price: number | null;
  sale_currency: string;
  default_markup_percent: number;
  public_visible: boolean;
  voltage: string | null;
};

export default async function ProductsPage() {
  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    return <main className="shell"><h1>Product catalog</h1><p className="muted">Supabase connection is not configured yet.</p><Link href="/dashboard">← Dashboard</Link></main>;
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("display_name,is_owner")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_owner) {
    return <main className="shell"><h1>Access not enabled</h1><p className="muted">This account does not have owner permissions.</p></main>;
  }

  const { data, error } = await supabase
    .from("products")
    .select("id,sku,status,sale_price,sale_currency,default_markup_percent,public_visible,voltage")
    .order("sku", { ascending: true })
    .limit(500);

  const products = (data ?? []) as Product[];

  return <main className="shell">
    <header className="topbar">
      <div><div className="eyebrow">Inventory & merchandising</div><div className="brand">TRUCK <span>STOP</span></div></div>
      <Link className="pill" href="/dashboard">← Dashboard</Link>
    </header>
    <h1 style={{fontFamily:"Space Grotesk",fontSize:30}}>Product catalog</h1>
    <p className="muted">Internal catalog records · owner access only · prices in GEL, USD or EUR.</p>
    {error ? <section className="panel" style={{marginTop:20}}><strong>Catalog is not available yet</strong><p className="muted">{error.message}</p><p className="muted">The database migration and owner profile must be active before catalog records can be displayed.</p></section> : <>
      <section className="grid" style={{marginTop:24}}>
        <Metric label="Products loaded" value={products.length}/>
        <Metric label="Active" value={products.filter(p=>p.status==="active").length}/>
        <Metric label="Visible in public store" value={products.filter(p=>p.public_visible).length}/>
        <Metric label="Draft / inactive" value={products.filter(p=>p.status!=="active").length}/>
      </section>
      <section className="panel" style={{marginTop:24,overflowX:"auto"}}>
        <table className="table">
          <thead><tr><th>SKU</th><th>Status</th><th>Sale price</th><th>Markup</th><th>Voltage</th><th>Public</th></tr></thead>
          <tbody>
            {products.map(p=><tr key={p.id}>
              <td><strong>{p.sku}</strong></td>
              <td><span className="pill">{p.status}</span></td>
              <td>{p.sale_price===null ? "Not set" : `${Number(p.sale_price).toFixed(2)} ${p.sale_currency}`}</td>
              <td>{Number(p.default_markup_percent).toFixed(1)}%</td>
              <td>{p.voltage || "—"}</td>
              <td>{p.public_visible ? "Yes" : "No"}</td>
            </tr>)}
            {products.length===0 && <tr><td colSpan={6} className="muted">No product records in the database yet. The existing public catalog has not been changed.</td></tr>}
          </tbody>
        </table>
      </section>
    </>}
  </main>;
}

function Metric({label,value}:{label:string,value:number}) {
  return <div className="panel"><div className="muted" style={{fontSize:13}}>{label}</div><div className="metric">{value.toLocaleString()}</div></div>;
}
