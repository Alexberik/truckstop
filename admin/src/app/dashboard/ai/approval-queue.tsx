"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Proposal={id:string;agent_id:string|null;action_type:string;target_type:string|null;target_id:string|null;payload:unknown;status:string;expires_at:string|null;created_at:string;ai_agents:{display_name:string;agent_key:string}|null};
export default function AIApprovalQueue({proposals,lang}:{proposals:Proposal[];lang:string}){
 const ru=lang==="ru",router=useRouter();
 const [busy,setBusy]=useState<string|null>(null),[notice,setNotice]=useState<{id:string;text:string;error:boolean}|null>(null);
 async function decide(id:string,decision:"approved"|"rejected"){
  setBusy(id);setNotice(null);
  try{
   const response=await fetch("/api/admin/ai-proposals/"+encodeURIComponent(id),{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({decision})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Request failed");
   setNotice({id,text:ru?(decision==="approved"?"Заявка подтверждена. Исполнение не запускалось.":"Заявка отклонена."):(decision==="approved"?"Proposal approved. No execution was triggered.":"Proposal rejected."),error:false});
   router.refresh();
  }catch(e){setNotice({id,text:e instanceof Error?e.message:"Request failed",error:true});}
  finally{setBusy(null);}
 }
 if(!proposals.length)return <section className="panel muted">{ru?"Нет заявок, ожидающих подтверждения.":"No proposals are waiting for approval."}</section>;
 return <div className="ai-proposal-list">{proposals.map(p=><article className="panel ai-proposal" key={p.id}>
  <div className="ai-proposal-head"><div><div className="eyebrow">{p.ai_agents?.display_name||p.ai_agents?.agent_key||"AI agent"} · {new Date(p.created_at).toLocaleString(ru?"ru-RU":"en-GB")}</div><h3>{p.action_type}</h3>
   <p className="muted">{p.target_type||"—"} · {p.target_id||"—"}</p></div>
   <span className="pill">{p.expires_at&&new Date(p.expires_at)<new Date()?(ru?"Истекла":"Expired"):(ru?"Ожидает":"Pending")}</span></div>
  <details><summary>{ru?"Посмотреть данные заявки":"Inspect proposal payload"}</summary><pre className="ai-payload">{JSON.stringify(p.payload,null,2)}</pre></details>
  {p.expires_at&&<p className="muted">{ru?"Срок действия":"Expires"}: {new Date(p.expires_at).toLocaleString(ru?"ru-RU":"en-GB")}</p>}
  <div className="ai-proposal-actions">
   <button className="button" disabled={busy!==null||Boolean(p.expires_at&&new Date(p.expires_at)<new Date())} onClick={()=>decide(p.id,"approved")}>{busy===p.id?(ru?"Обработка…":"Working…"):(ru?"Подтвердить":"Approve")}</button>
   <button className="button secondary" disabled={busy!==null} onClick={()=>decide(p.id,"rejected")}>{ru?"Отклонить":"Reject"}</button>
  </div>
  {notice?.id===p.id&&<p className={notice.error?"notice":"success"} role="status">{notice.text}</p>}
 </article>)}</div>;
}
