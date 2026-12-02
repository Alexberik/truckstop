import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    return <main className="shell"><h1>Truck Stop Admin</h1><p className="muted">Supabase environment variables are not configured in Vercel.</p></main>;
  }

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (!user) {
    if (authError) return <main className="shell"><h1>Session verification failed</h1><p className="muted">Supabase could not verify this session. Please sign in again.</p><p className="muted">Auth error: {authError.code || "unknown"} — {authError.message}</p></main>;
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase.from("user_profiles").select("display_name,is_owner").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.is_owner) {
    return <main className="shell"><div className="topbar"><div className="brand">TRUCK <span>STOP</span></div><span className="pill">Owner check failed</span></div><div className="panel"><h1>Could not verify owner access</h1><p className="muted">{profileError ? `Supabase profile query error (${profileError.code || "unknown"}): ${profileError.message}` : "No owner profile was found for this signed-in account."}</p><p className="muted">Diagnostic: <a href="/api/auth/diagnostics">/api/auth/diagnostics</a></p></div></main>;
  }

  const [productsResult, activeResult, ordersResult, approvalsResult, recentResult] = await Promise.all([
    supabase.from("products").select("*", { count: "exact", head: true }),
    supabase.from("products").select("*", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("orders").select("*", { count: "exact", head: true }),
    supabase.from("ai_action_proposals").select("*", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("orders").select("order_number,status,total,currency,created_at").order("created_at", { ascending: false }).limit(6)
  ]);

  const dataErrors = [
    productsResult.error && `Products: ${productsResult.error.code || "error"} — ${productsResult.error.message}`,
    activeResult.error && `Active products: ${activeResult.error.code || "error"} — ${activeResult.error.message}`,
    ordersResult.error && `Orders: ${ordersResult.error.code || "error"} — ${ordersResult.error.message}`,
    approvalsResult.error && `AI approvals: ${approvalsResult.error.code || "error"} — ${approvalsResult.error.message}`,
    recentResult.error && `Recent orders: ${recentResult.error.code || "error"} — ${recentResult.error.message}`
  ].filter(Boolean) as string[];

  return <main className="shell">
    <header className="topbar"><div><div className="eyebrow">Owner control center</div><div className="brand">TRUCK <span>STOP</span> <small className="muted" style={{fontSize:13,fontWeight:400}}>AI BUSINESS OS</small></div></div><div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}><a className="pill" href="/dashboard/products">Products catalog</a><span className="pill">{profile.display_name || "Owner"}</span></div></header>
    <h1 style={{fontFamily:"Space Grotesk",fontSize:30}}>Business overview</h1>
    <p className="muted">Your operations, inventory and customer activity in one place.</p>
    {dataErrors.length > 0 && <section className="panel" style={{marginTop:20,borderColor:"#b7791f"}}><strong>Some database queries failed</strong><p className="muted">Numbers below are not treated as zero when the database query fails. Apply the owner read-access migration in Supabase, then refresh this page.</p><ul>{dataErrors.map((e,i)=><li key={i} style={{fontSize:13,marginTop:6}}>{e}</li>)}</ul></section>}
    <section className="grid" style={{marginTop:24}}>
      <Metric label="Products in catalog" value={productsResult.error ? "Error" : productsResult.count ?? 0}/>
      <Metric label="Active products" value={activeResult.error ? "Error" : activeResult.count ?? 0}/>
      <Metric label="Orders recorded" value={ordersResult.error ? "Error" : ordersResult.count ?? 0}/>
      <Metric label="AI approvals pending" value={approvalsResult.error ? "Error" : approvalsResult.count ?? 0}/>
    </section>
    <h2 className="section-title">Recent orders</h2>
    <section className="panel" style={{overflowX:"auto"}}>
      <table className="table"><thead><tr><th>Order</th><th>Status</th><th>Total</th><th>Created</th></tr></thead><tbody>
      {(recentResult.data ?? []).map((order:any)=><tr key={order.order_number}><td>#{order.order_number}</td><td><span className="pill">{order.status}</span></td><td>{Number(order.total).toFixed(2)} {order.currency}</td><td>{new Date(order.created_at).toLocaleString()}</td></tr>)}
      {recentResult.error && <tr><td colSpan={4} className="muted">Could not load orders: {recentResult.error.message}</td></tr>}
      {!recentResult.error && (recentResult.data ?? []).length===0 && <tr><td colSpan={4} className="muted">No orders have been recorded yet.</td></tr>}
      </tbody></table>
    </section>
    <h2 className="section-title">Next modules</h2>
    <section className="grid"><a className="panel" href="/dashboard/products"><strong>Products catalog</strong><p style={{fontSize:13,color:"#8bd6a8"}}>Available now · Search, filter and edit product fields</p></a>{["Inventory control","Customer inbox","Procurement & pricing"].map(x=><div className="panel" key={x}><strong>{x}</strong><p className="muted" style={{fontSize:13}}>Not deployed yet · Next module</p></div>)}</section>
    <form action="/api/auth/signout" method="post" style={{marginTop:24}}><button className="button" type="submit">Sign out</button></form>
  </main>;
}

function Metric({label,value}:{label:string,value:number|string}) {
  return <div className="panel"><div className="muted" style={{fontSize:13}}>{label}</div><div className="metric">{typeof value === "number" ? value.toLocaleString() : value}</div></div>;
}
