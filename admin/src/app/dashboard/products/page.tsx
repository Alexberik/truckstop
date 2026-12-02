import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Translation = { language: string; name: string | null };
type Product = {
  id: string;
  sku: string;
  status: string | null;
  sale_price: number | string | null;
  sale_currency: string | null;
  min_stock: number | null;
  voltage: string | null;
  public_visible: boolean | null;
  product_translations: Translation[] | null;
};

export default async function ProductsPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (!user) {
    if (authError) return <main className="shell"><h1>Session verification failed</h1><p className="muted">{authError.message}</p><Link href="/login">Return to sign in</Link></main>;
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase.from("user_profiles")
    .select("display_name,is_owner").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.is_owner) {
    return <main className="shell"><h1>Owner access required</h1><p className="muted">{profileError?.message || "This account does not have owner permissions."}</p><Link href="/login">Sign in</Link></main>;
  }

  const { data, error } = await supabase.from("products")
    .select("id,sku,status,sale_price,sale_currency,min_stock,voltage,public_visible,product_translations(language,name)")
    .order("sku", { ascending: true }).limit(500);
  const products = (data || []) as Product[];
  const count = products.length;

  return <main className="shell">
    <header className="topbar">
      <div><div className="eyebrow">Truck Stop · Owner control center</div><div className="brand">TRUCK <span>STOP</span> <small className="muted" style={{fontSize:12,fontWeight:400}}>ADMIN</small></div></div>
      <nav style={{display:"flex",gap:10,flexWrap:"wrap"}}><Link className="pill" href="/dashboard">Overview</Link><span className="pill" style={{borderColor:"var(--orange)",color:"#fff"}}>Products</span><span className="pill">Inventory · planned</span><span className="pill">Orders · planned</span></nav>
    </header>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"end",gap:16,flexWrap:"wrap"}}>
      <div><div className="eyebrow">Catalog management</div><h1 style={{fontFamily:"Space Grotesk",fontSize:30,margin:"8px 0"}}>Products</h1><p className="muted">Live records from Supabase. This first release is intentionally read-only; edits are disabled until protected write APIs and audit logging are deployed.</p></div>
      <div className="panel"><div className="muted" style={{fontSize:12}}>Loaded records</div><div className="metric">{error ? "—" : count}</div></div>
    </div>
    {error && <section className="panel" style={{marginTop:20,borderColor:"#b7791f"}}><strong>Could not load catalog</strong><p className="muted">{error.code || "DB_ERROR"} — {error.message}</p><p className="muted">Check owner SELECT grants and the products/product_translations RLS policies in Supabase.</p></section>}
    {!error && <section className="panel" style={{marginTop:22,overflowX:"auto"}}>
      <table className="table"><thead><tr><th>SKU</th><th>Product</th><th>Status</th><th>Price</th><th>Voltage</th><th>Min. stock</th><th>Storefront</th></tr></thead><tbody>
        {products.map((p) => {
          const names = p.product_translations || [];
          const title = names.find((x) => x.language === "en")?.name || names.find((x) => x.language === "ru")?.name || names[0]?.name || "Name not translated";
          return <tr key={p.id}>
            <td style={{fontWeight:700,whiteSpace:"nowrap"}}>{p.sku}</td><td>{title}<div className="muted" style={{fontSize:11}}>{names.map((x) => x.language.toUpperCase()).join(" · ")}</div></td>
            <td><span className="pill">{p.status || "—"}</span></td>
            <td style={{whiteSpace:"nowrap"}}>{p.sale_price == null ? "—" : Number(p.sale_price).toFixed(2)} {p.sale_currency || "GEL"}</td>
            <td>{p.voltage || "—"}</td><td>{p.min_stock ?? "—"}</td><td>{p.public_visible ? <span style={{color:"#8bd6a8"}}>Visible</span> : <span className="muted">Hidden</span>}</td>
          </tr>;
        })}
        {count === 0 && <tr><td colSpan={7} className="muted">No product records found. This does not import the public JSON catalog automatically.</td></tr>}
      </tbody></table>
    </section>}
    <p className="muted" style={{fontSize:12,marginTop:16}}>Showing up to 500 products · Sorted by SKU · No stock or cost values are invented.</p>
    <form action="/api/auth/signout" method="post" style={{marginTop:22}}><button className="button" type="submit">Sign out</button></form>
  </main>;
}
