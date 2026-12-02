import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import ProductsTable from "./products-table";

export const dynamic = "force-dynamic";

type Product = {
  id: string;
  sku: string;
  status: string | null;
  sale_price: number | string | null;
  sale_currency: string | null;
  min_stock: number | null;
  voltage: string | null;
  storefront_stock_status: string | null;
  public_visible: boolean | null;
  product_translations: { language: string; name: string | null }[] | null;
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
    .select("id,sku,status,sale_price,sale_currency,min_stock,voltage,storefront_stock_status,public_visible,product_translations(language,name)")
    .order("sku", { ascending: true }).limit(500);
  const products = (data || []) as Product[];

  return <main className="shell">
    <header className="topbar">
      <div><div className="eyebrow">Truck Stop · Owner control center</div><div className="brand">TRUCK <span>STOP</span> <small className="muted" style={{fontSize:12,fontWeight:400}}>ADMIN</small></div></div>
      <nav style={{display:"flex",gap:10,flexWrap:"wrap"}}><Link className="pill" href="/dashboard">Overview</Link><span className="pill" style={{borderColor:"var(--orange)",color:"#fff"}}>Products</span><span className="pill">Inventory · next</span><span className="pill">Orders · next</span></nav>
    </header>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"end",gap:16,flexWrap:"wrap"}}>
      <div><div className="eyebrow">Catalog management</div><h1 style={{fontFamily:"Space Grotesk",fontSize:30,margin:"8px 0"}}>Products</h1><p className="muted">Live Supabase catalog with instant search and filters. Product writes remain locked until owner write policies and audit logging are verified.</p></div>
      <div className="panel"><div className="muted" style={{fontSize:12}}>Loaded records</div><div className="metric">{error ? "—" : products.length}</div></div>
    </div>
    {error && <section className="panel" style={{marginTop:20,borderColor:"#b7791f"}}><strong>Could not load catalog</strong><p className="muted">{error.code || "DB_ERROR"} — {error.message}</p><p className="muted">Check owner SELECT grants and products/product_translations RLS policies in Supabase.</p></section>}
    {!error && <section className="panel" style={{marginTop:22}}>
      <ProductsTable products={products} />
    </section>}
    <p className="muted" style={{fontSize:12,marginTop:16}}>Showing up to 500 products · Sorted by SKU · No stock or cost values are invented.</p>
    <form action="/api/auth/signout" method="post" style={{marginTop:22}}><button className="button" type="submit">Sign out</button></form>
  </main>;
}