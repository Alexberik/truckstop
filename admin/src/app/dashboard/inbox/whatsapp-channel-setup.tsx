"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
export default function WhatsAppChannelSetup({lang,phoneNumberId,displayName,enabled,credentialsReady}:{lang:string;phoneNumberId:string;displayName:string;enabled:boolean;credentialsReady:boolean}){
 const ru=lang==="ru",t=(en:string,ruText:string)=>ru?ruText:en,router=useRouter();
 const [phone,setPhone]=useState(phoneNumberId),[name,setName]=useState(displayName||"Truck Stop WhatsApp");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setMessage("");setError(false);
  try{const r=await fetch("/api/admin/inbox/whatsapp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phoneNumberId:phone,displayName:name})});const d=await r.json();if(!r.ok)throw new Error(d.error||t("Could not save channel.","Не удалось сохранить канал."));setMessage(d.message);router.refresh();}
  catch(e){setError(true);setMessage(e instanceof Error?e.message:t("Request failed.","Ошибка запроса."));}finally{setBusy(false);}
 }
 return <section className="panel whatsapp-setup">
  <div className="whatsapp-setup-heading"><div><div className="eyebrow">{t("CHANNEL CONFIGURATION","НАСТРОЙКА КАНАЛА")}</div><h2>{t("WhatsApp Business Cloud API","WhatsApp Business Cloud API")}</h2><p className="muted">{t("Credentials stay in Vercel server environment variables. They are never stored in the database or shown here.","Ключи хранятся только в серверных переменных Vercel. В базе и интерфейсе они не сохраняются.")}</p></div><span className={enabled&&credentialsReady?"channel-status connected":"channel-status"}>{enabled&&credentialsReady?t("Ready":"Готов"):t("Not connected","Не подключён")}</span></div>
  <form className="whatsapp-setup-form" onSubmit={submit}>
   <label>{t("Meta Phone number ID","Phone number ID из Meta")}<input className="input" value={phone} onChange={e=>setPhone(e.target.value)} inputMode="numeric" required pattern="[0-9]{5,30}" placeholder="123456789012345"/></label>
   <label>{t("Channel display name","Название канала")}<input className="input" value={name} onChange={e=>setName(e.target.value)} maxLength={80} required/></label>
   <button className="button" disabled={busy}>{busy?t("Saving…","Сохранение…"):t("Save channel","Сохранить канал")}</button>
  </form>
  {!credentialsReady&&<p className="notice">{t("The channel is saved as disabled until the required server environment variables are added in Vercel and this Phone number ID matches WHATSAPP_PHONE_NUMBER_ID.","Канал сохранится выключенным, пока в Vercel не будут добавлены серверные переменные и Phone number ID не совпадёт с WHATSAPP_PHONE_NUMBER_ID.")}</p>}
  {message&&<p className={error?"notice":"success"} role="status">{message}</p>}
 </section>;
}
