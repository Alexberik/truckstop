"use client";
import {createSupabaseBrowserClient} from "@/lib/supabase/browser";
import {useMemo,useState,type CSSProperties} from "react";
import {useRouter} from "next/navigation";

type Product={
 id:string;sku:string;status:string|null;sale_price:number|string|null;sale_currency:string|null;
 min_stock:number|null;voltage:string|null;storefront_stock_status:string|null;public_visible:boolean|null;
 product_translations:{language:string;name:string|null}[]|null;images:{id:string;storagePath:string;url:string;isPrimary:boolean;sortOrder:number}[];
};
type Draft={sale_price:string;sale_currency:string;status:string;voltage:string;min_stock:string;public_visible:boolean};

export default function ProductsTable({products,lang="en"}:{products:Product[];lang?:"en"|"ru"}) {
 const ru=lang==="ru",t=(en:string,ruText:string)=>ru?ruText:en,router=useRouter();
 const [query,setQuery]=useState(""),[status,setStatus]=useState("all"),[visibility,setVisibility]=useState("all"),[editing,setEditing]=useState<string|null>(null),[draft,setDraft]=useState<Draft|null>(null),[saving,setSaving]=useState(false),[uploading,setUploading]=useState<string|null>(null),[message,setMessage]=useState("");
 const filtered=useMemo(()=>products.filter(p=>{const title=(p.product_translations||[]).map(x=>x.name||"").join(" ");return [p.sku,title,p.voltage||""].join(" ").toLowerCase().includes(query.trim().toLowerCase())&&(status==="all"||(p.status||"unknown")===status)&&(visibility==="all"||(visibility==="visible"?p.public_visible:!p.public_visible));}),[products,query,status,visibility]);
 const statuses=Array.from(new Set(products.map(p=>p.status||"unknown"))).sort();
 function begin(p:Product){setMessage("");setEditing(p.id);setDraft({sale_price:p.sale_price==null?"":String(p.sale_price),sale_currency:p.sale_currency||"GEL",status:p.status||"",voltage:p.voltage||"",min_stock:p.min_stock==null?"":String(p.min_stock),public_visible:Boolean(p.public_visible)});}
 async function save(id:string){if(!draft)return;setSaving(true);setMessage("");try{const response=await fetch("/api/admin/products/"+encodeURIComponent(id),{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({sale_price:draft.sale_price.trim()===""?null:Number(draft.sale_price),sale_currency:draft.sale_currency.trim().toUpperCase(),status:draft.status,voltage:draft.voltage.trim()||null,min_stock:draft.min_stock.trim()===""?null:Number(draft.min_stock),public_visible:draft.public_visible})});const result=await response.json();if(!response.ok)throw new Error(result.error||t("Product update failed.","Не удалось сохранить товар."));setEditing(null);setDraft(null);setMessage(t("Product saved.","Товар сохранён."));router.refresh();}catch(e){setMessage(e instanceof Error?e.message:t("Product update failed.","Не удалось сохранить товар."));}finally{setSaving(false);}}
 async function uploadImages(product:Product,event:React.ChangeEvent<HTMLInputElement>){
   const files=Array.from(event.target.files||[]);event.target.value="";
   if(!files.length)return;
   const allowed=new Set(["image/jpeg","image/png","image/webp","image/avif"]);
   const invalid=files.find(file=>!allowed.has(file.type)||file.size>10*1024*1024);
   if(invalid){setMessage(t("Use JPG, PNG, WebP or AVIF images up to 10 MB each.","Допустимы JPG, PNG, WebP или AVIF до 10 МБ каждый."));return;}
   setUploading(product.id);setMessage("");
   const supabase=createSupabaseBrowserClient();const uploaded:string[]=[];
   try{
     const rows=[];
     for(const file of files){
       const ext=file.name.split(".").pop()?.toLowerCase()||"jpg";
       const path=product.id+"/"+Date.now()+"-"+crypto.randomUUID()+"."+ext;
       const {error}=await supabase.storage.from("product-images").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
       if(error)throw error;
       uploaded.push(path);
       rows.push({product_id:product.id,storage_path:path,alt_text:product.sku,sort_order:product.images.length+rows.length,is_primary:product.images.length===0&&rows.length===0});
     }
     const {error:insertError}=await supabase.from("product_images").insert(rows);
     if(insertError)throw insertError;
     setMessage(t(files.length+" photo(s) uploaded.","Загружено фото: "+files.length));router.refresh();
   }catch(e){
     if(uploaded.length)await supabase.storage.from("product-images").remove(uploaded);
     setMessage(e instanceof Error?e.message:t("Photo upload failed.","Не удалось загрузить фото."));
   }finally{setUploading(null);}
 }
 const field=(value:string,onChange:(v:string)=>void,aria:string,type:"text"|"number"="text",style:CSSProperties={})=><input className="input compact-input" style={style} type={type} aria-label={aria} value={value} onChange={e=>onChange(e.target.value)}/>;
 return <><div className="filters"><input className="input search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("Search SKU, product name or voltage…","Поиск по SKU, названию или напряжению…")} aria-label={t("Search products","Поиск товаров")}/>
 <select className="input filter-select" value={status} onChange={e=>setStatus(e.target.value)} aria-label={t("Filter by status","Фильтр по статусу")}><option value="all">{t("All statuses","Все статусы")}</option>{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select>
 <select className="input filter-select" value={visibility} onChange={e=>setVisibility(e.target.value)} aria-label={t("Filter by storefront visibility","Видимость на сайте")}><option value="all">{t("All storefront states","Все состояния сайта")}</option><option value="visible">{t("Visible","Виден")}</option><option value="hidden">{t("Hidden","Скрыт")}</option></select><span className="pill">{filtered.length} / {products.length} {t("products","товаров")}</span></div>
 {message&&<p role="status" className="muted" style={{fontSize:13,marginBottom:12}}>{message}</p>}
 <div style={{overflowX:"auto"}}><table className="table product-table"><thead><tr><th>{t("Product photo","Фото товара")}</th><th>SKU</th><th>{t("Product","Товар")}</th><th>{t("Status","Статус")}</th><th>{t("Price","Цена")}</th><th>{t("Voltage","Напряжение")}</th><th>{t("Availability","Наличие")}</th><th>{t("Min. stock","Мин. остаток")}</th><th>{t("Storefront","На сайте")}</th><th>{t("Action","Действие")}</th></tr></thead><tbody>
 {filtered.map(p=>{const names=p.product_translations||[],title=names.find(x=>x.language===lang)?.name||names[0]?.name||t("Name not translated","Нет перевода"),active=editing===p.id&&draft!==null;
 return <tr key={p.id}><td><div className="product-gallery">{p.images.length?p.images.map(image=><ProductImageThumb key={image.id} image={image} title={title} primary={image.isPrimary}/>):<div className="product-photo-empty">{t("No photo linked","Фото не привязано")}</div>}</div><div className="product-image-meta">{p.images.length} {t("photo(s)","фото")}</div><label className="product-upload">{uploading===p.id?t("Uploading…","Загрузка…"):t("＋ Add photos","＋ Добавить фото")}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple disabled={uploading!==null} onChange={e=>void uploadImages(p,e)}/></label></td><td style={{fontWeight:700,whiteSpace:"nowrap"}}>{p.sku}</td><td className="product-name-cell">{title}<div className="muted" style={{fontSize:11}}>{names.map(x=>x.language.toUpperCase()).join(" · ")}</div></td>
 {active?<><td>{field(draft.status,v=>setDraft({...draft,status:v}),t("Status","Статус"))}</td><td><div style={{display:"flex",gap:4}}>{field(draft.sale_price,v=>setDraft({...draft,sale_price:v}),t("Sale price","Цена продажи"),"number",{minWidth:82})}{field(draft.sale_currency,v=>setDraft({...draft,sale_currency:v.toUpperCase()}),t("Currency","Валюта"),"text",{width:64})}</div></td><td>{field(draft.voltage,v=>setDraft({...draft,voltage:v}),t("Voltage","Напряжение"))}</td><td>{p.storefront_stock_status==="order"?t("On order","Под заказ"):t("In stock","В наличии")}</td><td>{field(draft.min_stock,v=>setDraft({...draft,min_stock:v}),t("Minimum stock","Минимальный остаток"),"number",{width:80})}</td><td><label style={{display:"flex",gap:6,alignItems:"center"}}><input type="checkbox" checked={draft.public_visible} onChange={e=>setDraft({...draft,public_visible:e.target.checked})}/>{t("Visible","Виден")}</label></td><td style={{whiteSpace:"nowrap"}}><button className="button" disabled={saving} onClick={()=>save(p.id)}>{saving?t("Saving…","Сохранение…"):t("Save","Сохранить")}</button> <button className="pill" disabled={saving} onClick={()=>{setEditing(null);setDraft(null)}}>{t("Cancel","Отмена")}</button></td></>:<><td><span className="pill">{p.status||"—"}</span></td><td style={{whiteSpace:"nowrap"}}>{p.sale_price==null?"—":Number(p.sale_price).toFixed(2)} {p.sale_currency||"GEL"}</td><td>{p.voltage||"—"}</td><td>{p.storefront_stock_status==="order"?t("On order","Под заказ"):t("In stock","В наличии")}</td><td>{p.min_stock??"—"}</td><td>{p.public_visible?t("Visible","Виден"):t("Hidden","Скрыт")}</td><td><button className="pill" disabled={editing!==null} onClick={()=>begin(p)}>{t("Edit","Изменить")}</button></td></>}</tr>;})}
 {filtered.length===0&&<tr><td colSpan={10} className="muted">{t("No products match these filters.","По выбранным фильтрам товары не найдены.")}</td></tr>}</tbody></table></div></>;
}

function ProductImageThumb({image,title,primary}:{image:{id:string;storagePath:string;url:string;isPrimary:boolean;sortOrder:number};title:string;primary:boolean}){
 const[failed,setFailed]=useState(false);
 if(failed)return <div className="product-thumb-failed" title={image.storagePath}>{title}<small>Image unavailable</small></div>;
 return <a className={"product-thumb"+(primary?" primary":"")} href={image.url} target="_blank" rel="noreferrer" title="Open product photo">
   <img src={image.url} alt={title} loading="lazy" onError={()=>setFailed(true)}/>
   {primary&&<span>★</span>}
 </a>;
}
