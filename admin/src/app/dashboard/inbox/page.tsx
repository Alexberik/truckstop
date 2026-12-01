import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  let supabase;
  try { supabase = await createSupabaseServerClient(); }
  catch { return <main className="shell"><h1>Customer inbox</h1><p className="muted">Supabase environment variables are not configured.</p><Link href="/dashboard">← Dashboard</Link></main>; }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("user_profiles").select("is_owner").eq("id", user.id).maybeSingle();
  if (!profile?.is_owner) return <main className="shell"><h1>Access not enabled</h1><p className="muted">Owner permissions are required.</p></main>;

  const { data, error } = await supabase.from("conversations")
    .select("id,status,language,last_message_at,channel:channels(channel_type,display_name),customer:customers(display_name),messages(content,direction,sender_type,created_at)")
    .order("last_message_at", { ascending: false, nullsFirst: false }).limit(100);
  const rows = (data ?? []) as any[];

  return <main className="shell">
    <header className="topbar"><div><div className="eyebrow">Customer communications</div><div className="brand">TRUCK <span>STOP</span></div></div><Link className="pill" href="/dashboard">← Dashboard</Link></header>
    <h1 style={{fontFamily:"Space Grotesk",fontSize:30}}>Customer inbox</h1>
    <p className="muted">Unified conversation overview · WhatsApp, website, email and social channels · read-only in this release.</p>
    {error ? <section className="panel" style={{marginTop:20}}><strong>Inbox is not available yet</strong><p className="muted">{error.message}</p></section> : <section className="panel" style={{marginTop:24,overflowX:"auto"}}>
      <table className="table"><thead><tr><th>Customer</th><th>Channel</th><th>Last message</th><th>Language</th><th>Status</th><th>Updated</th></tr></thead><tbody>
        {rows.map((r,i)=>{const last=(r.messages ?? []).slice().sort((a:any,b:any)=>new Date(b.created_at).getTime()-new Date(a.created_at).getTime())[0];return <tr key={r.id ?? i}><td><strong>{r.customer?.display_name || "Unknown customer"}</strong></td><td>{r.channel?.display_name || r.channel?.channel_type || "—"}</td><td style={{maxWidth:320}}>{last?.content ? String(last.content).slice(0,180) : "No message text"}</td><td>{r.language || "—"}</td><td><span className="pill">{r.status}</span></td><td>{r.last_message_at ? new Date(r.last_message_at).toLocaleString() : "—"}</td></tr>})}
        {rows.length===0 && <tr><td colSpan={6} className="muted">No conversations received yet. Connect a messaging channel to begin collecting messages.</td></tr>}
      </tbody></table>
    </section>}
  </main>;
}
