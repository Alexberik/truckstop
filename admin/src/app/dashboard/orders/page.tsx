import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  let supabase;
  try { supabase = await createSupabaseServerClient(); }
  catch { return <main className="shell"><h1>Orders</h1><p className="muted">Supabase environment variables are not configured.</p><Link href="/dashboard">← Dashboard</Link></main>; }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("user_profiles").select("is_owner").eq("id", user.id).maybeSingle();
  if (!profile?.is_owner) return <main className="shell"><h1>Access not enabled</h1><p className="muted">Owner permissions are required.</p></main>;

  const { data, error } = await supabase.from("orders")
    .select("order_number,status,payment_status,total,currency,created_at,customer:customers(display_name)")
    .order("created_at", { ascending: false }).limit(500);
  const rows = (data ?? []) as any[];

  return <main className="shell">
    <header className="topbar"><div><div className="eyebrow">Sales operations</div><div className="brand">TRUCK <span>STOP</span></div></div><Link className="pill" href="/dashboard">← Dashboard</Link></header>
    <h1 style={{fontFamily:"Space Grotesk",fontSize:30}}>Orders</h1>
    <p className="muted">Owner-only order register · read-only in this release.</p>
    {error ? <section className="panel" style={{marginTop:20}}><strong>Orders are not available yet</strong><p className="muted">{error.message}</p></section> : <section className="panel" style={{marginTop:24,overflowX:"auto"}}>
      <table className="table"><thead><tr><th>Order</th><th>Customer</th><th>Order status</th><th>Payment</th><th>Total</th><th>Date</th></tr></thead><tbody>
        {rows.map((r,i)=><tr key={r.order_number ?? i}><td><strong>#{r.order_number}</strong></td><td>{r.customer?.display_name || "Guest / not set"}</td><td><span className="pill">{r.status}</span></td><td>{r.payment_status}</td><td>{Number(r.total).toFixed(2)} {r.currency}</td><td>{new Date(r.created_at).toLocaleString()}</td></tr>)}
        {rows.length===0 && <tr><td colSpan={6} className="muted">No orders recorded yet.</td></tr>}
      </tbody></table>
    </section>}
  </main>;
}
