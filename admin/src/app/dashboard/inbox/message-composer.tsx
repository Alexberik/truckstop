"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
export default function MessageComposer({lang,conversationId,enabled,channelType,lastInboundAt}:{lang:string;conversationId:string;enabled:boolean;channelType:string;lastInboundAt:string|null}){
 const ru=lang==="ru",t=(en:string,ruText:string)=>ru?ruText:en,router=useRouter();
 const [text,setText]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
 const inWindow=!!lastInboundAt&&Date.now()-new Date(lastInboundAt).getTime()<=24*60*60*1000;
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setMessage("");setError(false);
  try{const r=await fetch("/api/admin/inbox/conversations/"+conversationId+"/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text})});const d=await r.json();if(!r.ok)throw new Error(d.error||t("Message could not be sent.","Не удалось отправить сообщение."));setText("");setMessage(t("Message accepted by WhatsApp. Delivery status will update from webhook.","WhatsApp принял сообщение. Статус доставки обновится через webhook."));router.refresh();}
  catch(e){setError(true);setMessage(e instanceof Error?e.message:t("Request failed.","Ошибка запроса."));}finally{setBusy(false);}
 }
 if(channelType!=="whatsapp")return <div className="notice">{t("Reply integration for this channel is not enabled yet.","Отправка ответов для этого канала пока не подключена.")}</div>;
 return <form className="message-composer" onSubmit={submit}>
  <textarea className="input" rows={3} maxLength={4096} value={text} onChange={e=>setText(e.target.value)} placeholder={t("Write a reply…","Напишите ответ…")} disabled={!enabled||!inWindow}/>
  <div className="composer-footer"><span className="muted">{inWindow?t("Free-form reply window is open.","Окно свободных ответов открыто."):t("24-hour window expired or no inbound message. An approved template is required.","Окно 24 часов закрыто или нет входящего сообщения. Нужен утверждённый шаблон.")}</span><button className="button" disabled={!enabled||!inWindow||!text.trim()||busy}>{busy?t("Sending…","Отправка…"):t("Send reply","Отправить ответ")}</button></div>
  {message&&<p className={error?"notice":"success"} role="status">{message}</p>}
 </form>;
}
