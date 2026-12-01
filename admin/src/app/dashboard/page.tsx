import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  let supabase;
  try { supabase = await createSupabaseServerClient(); }
  catch { return <main className="shell"><h1>Truck Stop Admin</h1><p className="muted">Supabase environment variables are not configured in Vercel.</p></main>; }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("user_profiles").select("display_name,is_owner").eq("id",user.id).maybeSingle();
  if (!profile?.is_owner) {
    return <main className="shell"><div className="topbar"><div className="brand">TRUCK <span>STOP</span></div><span className="pill">Access not enabled</span></div><div className="panel"><h1>Owner profile required</h1><p className="muted">This account is authenticated but has not been granted owner access. Set is_owner=true for this exact Auth user in Supabase SQL Editor.</p></div></main>;
  }

  const [{count: productCount},{count: activeCount},{count: orderCount},{count: pendingApprovals}] = await Promise.all([
    supabase.from("products").select("*",{count:"exact",head:true}),
    supabase.from("products").select("*",{count:"exact",head:true}).eq("status","active"),
    supabase.from("orders").select("*",{count:"exact",head:true}),
    supabase.from("ai_action_proposals").select("*",{count:"exact",head:true}).eq("status","pending")
  ]);

  const { data: recentOrders } = await supabase.from("orders").select("order_number,status,total,currency,created_at").order("created_at",{ascending:false}).limit(6);

  return <main className="shell">
    <header className="topbar"><div><div className="eyebrow">Owner control center</div><div className="brand">TRUCK <span>STOP</span> <small className="muted" style={{fontSize:13,fontWeight:400}}>AI BUSINESS OS</small></div></div><div><span className="pill">{profile.display_name || user.email || "Owner"}</span></div></header>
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
    <h2 className="section-title">Business modules</h2>
    <section className="grid">
      <a className="panel" href="/dashboard/products"><strong>Product catalog ↗</strong><p className="muted" style={{fontSize:13}}>Open the owner-only catalog and review SKU, status, pricing and visibility.</p></a>
      <a className="panel" href="/dashboard/inventory"><strong>Inventory control ↗</strong><p className="muted" style={{fontSize:13}}>Review physical stock, reservations and warehouse availability.</p></a><a className="panel" href="/dashboard/orders"><strong>Orders ↗</strong><p className="muted" style={{fontSize:13}}>Review order status, payments and customer totals.</p></a><a className="panel" href="/dashboard/inbox"><strong>Customer inbox ↗</strong><p className="muted" style={{fontSize:13}}>Review conversations from connected customer channels.</p></a><div className="panel"><strong>Procurement & pricing</strong><p className="muted" style={{fontSize:13}}>Next implementation module.</p></div>
    </section>
    <form action="/api/auth/signout" method="post" style={{marginTop:24}}><button className="button" type="submit">Sign out</button></form>
  </main>;
}

function Metric({label,value}:{label:string,value:number}) {
  return <div className="panel"><div className="muted" style={{fontSize:13}}>{label}</div><div className="metric">{value.toLocaleString()}</div></div>;
}