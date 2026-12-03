import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import AdminNav from "@/components/admin-nav";
import AIApprovalQueue from "./approval-queue";

export const dynamic = "force-dynamic";

export default async function AIApprovalsPage({searchParams}:{searchParams:Promise<{lang?:string}>}) {
  const q=await searchParams,lang=q.lang==="ru"?"ru":"en",ru=lang==="ru";
  const supabase=await createSupabaseServerClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) redirect("/login");
  const {data:profile,error:profileError}=await supabase.from("user_profiles").select("is_owner").eq("id",user.id).maybeSingle();
  if(profileError||!profile?.is_owner) return <main className="shell"><AdminNav lang={lang} active="ai"/><section className="panel"><h1>{ru?"Доступ владельца не подтверждён":"Owner access could not be verified"}</h1><p className="muted">{profileError?.message||"Owner only"}</p></section></main>;

  const [pendingResult,historyResult,agentsResult]=await Promise.all([
    supabase.from("ai_action_proposals").select("id,agent_id,action_type,target_type,target_id,payload,status,expires_at,created_at,decided_at,decided_by,ai_agents(display_name,agent_key)").eq("status","pending").order("created_at",{ascending:false}).limit(100),
    supabase.from("ai_action_proposals").select("id,agent_id,action_type,target_type,target_id,payload,status,expires_at,created_at,decided_at,decided_by,ai_agents(display_name,agent_key)").neq("status","pending").order("decided_at",{ascending:false,nullsFirst:false}).limit(50),
    supabase.from("ai_agents").select("id,agent_key,display_name,enabled").order("display_name")
  ]);
  return <main className="shell">
    <AdminNav lang={lang} active="ai"/>
    <div className="page-heading"><div><div className="eyebrow">AI · HUMAN APPROVAL GATE</div>
      <h1>{ru?"Подтверждение действий AI":"AI action approvals"}</h1>
      <p className="muted">{ru?"AI предлагает действия, владелец принимает решение. Подтверждение здесь не запускает внешнее исполнение автоматически.":"AI proposes actions; the owner decides. Approval here does not automatically execute external actions."}</p>
    </div></div>
    {(pendingResult.error||historyResult.error||agentsResult.error)&&<section className="panel data-warning" style={{marginTop:18}}>
      <strong>{ru?"Ошибка загрузки очереди":"Could not load approval data"}</strong>
      <p>{pendingResult.error?.message||historyResult.error?.message||agentsResult.error?.message}</p>
    </section>}
    <section className="grid" style={{marginTop:20}}>
      <Metric label={ru?"Ожидают решения":"Awaiting decision"} value={pendingResult.error?"—":(pendingResult.data||[]).length}/>
      <Metric label={ru?"AI-агентов":"AI agents"} value={agentsResult.error?"—":(agentsResult.data||[]).length}/>
      <Metric label={ru?"Активных агентов":"Enabled agents"} value={agentsResult.error?"—":(agentsResult.data||[]).filter((x:any)=>x.enabled).length}/>
    </section>
    <h2 className="section-title">{ru?"Очередь подтверждения":"Pending approval queue"}</h2>
    <AIApprovalQueue proposals={(pendingResult.data||[]) as any} lang={lang}/>
    <h2 className="section-title">{ru?"История решений":"Decision history"}</h2>
    <section className="panel table-wrap"><table className="table"><thead><tr>
      <th>{ru?"Дата":"Date"}</th><th>{ru?"Агент":"Agent"}</th><th>{ru?"Действие":"Action"}</th><th>{ru?"Статус":"Status"}</th><th>{ru?"Решение":"Decision time"}</th>
    </tr></thead><tbody>
      {(historyResult.data||[]).map((p:any)=><tr key={p.id}><td>{new Date(p.created_at).toLocaleString(ru?"ru-RU":"en-GB")}</td>
        <td>{p.ai_agents?.display_name||p.ai_agents?.agent_key||"—"}</td><td>{p.action_type}</td>
        <td><span className="pill">{p.status}</span></td><td>{p.decided_at?new Date(p.decided_at).toLocaleString(ru?"ru-RU":"en-GB"):"—"}</td></tr>)}
      {historyResult.error&&<tr><td colSpan={5}>{historyResult.error.message}</td></tr>}
      {!historyResult.error&&(historyResult.data||[]).length===0&&<tr><td colSpan={5} className="muted">{ru?"Решений пока нет.":"No decisions recorded yet."}</td></tr>}
    </tbody></table></section>
    <p className="notice">{ru?"В этой версии кнопки подтверждения меняют только статус заявки и записывают аудит. Торговля, отправка сообщений, изменение цен и складские операции не выполняются автоматически.":"In this release, decisions only update proposal status and write an audit record. Trading, messaging, price changes and inventory actions are not executed automatically."}</p>
  </main>;
}
function Metric({label,value}:{label:string,value:number|string}){return <div className="panel"><div className="muted metric-label">{label}</div><div className="metric">{typeof value==="number"?value.toLocaleString():value}</div></div>}
