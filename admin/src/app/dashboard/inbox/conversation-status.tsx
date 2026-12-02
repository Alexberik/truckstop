"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function ConversationStatus({lang,id,status}:{lang:string;id:string;status:string}){
 const ru=lang==="ru",router=useRouter(),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function change(value:string){setBusy(true);setError("");try{const r=await fetch("/api/admin/inbox/conversations/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:value})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Update failed");router.refresh();}catch(e){setError(e instanceof Error?e.message:"Update failed");}finally{setBusy(false);}}
 const labels:Record<string,string>={open:ru?"Открыт":"Open",pending:ru?"Ожидает":"Pending",closed:ru?"Закрыт":"Closed",human_handoff:ru?"Передан оператору":"Human handoff"};
 return <div className="conversation-status-control"><select className="input" value={status} disabled={busy} onChange={e=>change(e.target.value)}>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>{error&&<small className="error-text">{error}</small>}</div>;
}
