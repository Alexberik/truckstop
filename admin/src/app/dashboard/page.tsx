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
    if (authError) {
      return <main className="shell"><h1>Session verification failed</h1><p className="muted">Supabase could not verify this session. Please sign in again.</p><p className="muted">Auth error: {authError.code || "unknown"} — {authError.message}</p></main>;
    }
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("display_name,is_owner")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    return <main className="shell">
      <div className="topbar"><div className="brand">TRUCK <span>STOP</span></div><span className="pill">Profile check failed</span></div>
      <div className="panel">
        <h1>Could not verify owner access</h1>
        <p className="muted">The account is signed in, but Supabase returned an error while reading its owner profile. This is different from an account without owner access.</p>
        <p><strong>Error code:</strong> {profileError.code || "not provided"}</p>
        <p><strong>Message:</strong> {profileError.message}</p>
        <p className="muted">A safe session diagnostic is available at <a href="/api/auth/diagnostics">/api/auth/diagnostics</a>. It does not return your email, user ID, or access tokens.</p>
      </div>
      <form action="/api/auth/signout" method="post" style={{marginTop:24}}><button className="button" type="submit">Sign out</button></form>
    </main>;
  }

  if (!profile) {
    return <main className="shell">
      <div className="topbar"><div className="brand">TRUCK <span>STOP</span></div><span className="pill">Profile not found</span></div>
      <div className="panel"><h1>Owner profile not found</h1><p className="muted">The signed-in account has no visible row in public.user_profiles. Check that the profile ID matches the authenticated account and that its SELECT policy allows this user.</p><p className="muted">Session diagnostic: <a href="/api/auth/diagnostics">/api/auth/diagnostics</a></p></div>
      <form action="/api/auth/signout" method="post" style={{marginTop:24}}><button className="button" type="submit">Sign out</button></form>
    </main>;
  }

  if (!profile.is_owner) {
    return <main className="shell">
      <div className="topbar"><div className="brand">TRUCK <span>STOP</span></div><span className="pill">Access not enabled</span></div>
      <div className="panel"><h1>Owner access is disabled</h1><p className="muted">The profile was successfully read, but is_owner is false. Enable owner access for this exact Auth user in Supabase.</p></div>
      <form action="/api/auth/signout" method="post" style={{marginTop:24}}><button className="button" type="submit">Sign out</button></form>
    </main>;
  }

  const [{count: productCount},{count: activeCount},{count: orderCount},{count: pendingApprovals}] = await Promise.all([
    supabase.from("products").select("*",{count:"exact",head:true}),
    supabase.from("products").select("*",{count:"exact",head:true}).eq("status","active"),
    supabase.from("orders").select("*",{count:"exact",head:true}),
    supabase.from("ai_action_proposals").select("*",{count:"exact",head:true}).eq("status","pending")
  ]);

  const { data: recentOrders } = await supabase.from("orders").select("order_number,status,total,currency,created_at").order("created_at",{ascending:false}).limit(6);

  return <main className="shell">
    <header className="topbar"><div><div className="eyebrow">Owner control center</div><div className="brand">TRUCK <span>STOP</span> <small className="muted" style={{fontSize:13,fontWeight:400}}>AI BUSINESS OS</small></div></div><div><span className="pill">{profile.display_name || "Owner"}</span></div></header>
    <h1 style={{fontFamily:"Space Grotesk",fontSize:30}}>Business overview</h1>
    <p className="muted">Your operations, inventory and customer activity in one place.</p>
    <section className="grid" style={{marginTop:24}}>
      <Metric label="Products in catalog" value={productCount ?? 0}/>
      <Metric label="Active products" value={activeCount ?? 0}/>
      <Metric label="Orders recorded" value={orderCount ?? 0}/>
      <Metric label="AI approvals pending" value={pendingApprovals ?? 0}/>
    </section>
    <h2 className="section-title">Recent orders</h2>
    <section className="panel" style={{overflowX:"auto"}}>
      <table className="table"><thead><tr><th>Order</th><th>Status</th><th>Total</th><th>Created</th></tr></thead><tbody>
      {(recentOrders ?? []).map((order:any)=><tr key={order.order_number}><td>#{order.order_number}</td><td><span className="pill">{order.status}</span></td><td>{Number(order.total).toFixed(2)} {order.currency}</td><td>{new Date(order.created_at).toLocaleString()}</td></tr>)}
      {(!recentOrders || recentOrders.length===0) && <tr><td colSpan={4} className="muted">No orders yet. Your store data will appear here after the database is connected.</td></tr>}
      </tbody></table>
    </section>
    <h2 className="section-title">Next modules</h2>
    <section className="grid">
      {["Product catalog","Inventory control","Customer inbox","Procurement & pricing"].map(x=><div className="panel" key={x}><strong>{x}</strong><p className="muted" style={{fontSize:13}}>Planned for the next implementation sprint.</p></div>)}
    </section>
    <form action="/api/auth/signout" method="post" style={{marginTop:24}}><button className="button" type="submit">Sign out</button></form>
  </main>;
}

function Metric({label,value}:{label:string,value:number}) {
  return <div className="panel"><div className="muted" style={{fontSize:13}}>{label}</div><div className="metric">{value.toLocaleString()}</div></div>;
}
