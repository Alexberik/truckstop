"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function SupplierForm({ lang }: { lang: string }) {
  const ru=lang==="ru", router=useRouter();
  const [name,setName]=useState(""),[country,setCountry]=useState(""),[email,setEmail]=useState(""),[contact,setContact]=useState("");
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setMessage("");setError(false);
    try{
      const r=await fetch("/api/admin/procurement/suppliers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,country,email,contact})});
      const data=await r.json();if(!r.ok)throw new Error(data.error||"Request failed");
      setMessage(ru?"Поставщик добавлен.":"Supplier added.");setName("");setCountry("");setEmail("");setContact("");router.refresh();
    }catch(x){setError(true);setMessage(x instanceof Error?x.message:"Request failed");}
    finally{setBusy(false);}
  }
  return <section className="panel" style={{marginTop:20}}>
    <h2>{ru?"Добавить поставщика":"Add supplier"}</h2>
    <form className="adjustment-form" onSubmit={submit}>
      <label>{ru?"Название *":"Supplier name *"}<input className="input" value={name} onChange={e=>setName(e.target.value)} minLength={2} maxLength={160} required/></label>
      <label>{ru?"Страна":"Country"}<input className="input" value={country} onChange={e=>setCountry(e.target.value)} maxLength={100}/></label>
      <label>Email<input className="input" type="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={254}/></label>
      <label>{ru?"Контакт":"Contact"}<input className="input" value={contact} onChange={e=>setContact(e.target.value)} maxLength={200}/></label>
      <button className="button" disabled={busy}>{busy?(ru?"Сохраняю…":"Saving…"):(ru?"Сохранить поставщика":"Save supplier")}</button>
      {message&&<p className={error?"notice":"success"} role="status">{message}</p>}
    </form>
  </section>;
}
