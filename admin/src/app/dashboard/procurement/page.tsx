import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import AdminNav from "@/components/admin-nav";
import SupplierForm from "./supplier-form";
export const dynamic = "force-dynamic";
export default async function ProcurementPage({searchParams}:{searchParams:Promise<{lang?:string}>}) {
 const q=await searchParams,lang=q.lang==="ru"?"ru":"en",ru=lang==="ru",s=await createSupabaseServerClient();
 const {data:{user}}=await s.auth.getUser();if(!user)redirect("/login");
 const {data:profile,error:profileError}=await s.from("user_profiles").select("is_owner").eq("id",user.id).maybeSingle();
 if(profileError||!profile?.is_owner)return <main className="shell"><AdminNav lang={lang} active="procurement"/><section className="panel"><h1>{ru?"Доступ владельца не подтверждён":"Owner access could not be verified"}</h1><p className="muted">{profileError?.message||"Owner only"}</p></section></main>;
 const [sup,po,pr]=await Promise.all([
  s.from("suppliers").select("id,name,country,email,contact").order("name"),
  s.from("purchase_orders").select("id,status,currency,expected_at,created_at,suppliers(name),purchase_order_items(id)").order("created_at",{ascending:false}).limit(100),
  s.from("products").select("id,sku,current_unit_cost,cost_currency,sale_price,sale_currency").order("sku").limit(500)
 ]);
 const suppliers=sup.data||[],orders=po.data||[],products=pr.data||[];
 const errors=[sup.error,po.error,pr.error].filter(Boolean);
 return <main className="shell"><AdminNav lang={lang} active="procurement"/>
  <div className="page-heading"><div><div className="eyebrow">{ru?"ПОСТАВЩИКИ И ЗАКУПКИ":"SUPPLIERS & PURCHASING"}</div><h1>{ru?"Закупки и цены":"Procurement & pricing"}</h1><p className="muted">{ru?"Поставщики, закупочные заказы и себестоимость.":"Suppliers, purchase orders and unit costs."}</p></div></div>
  {errors.length>0&&<section className="panel data-warning" style={{marginTop:18}}><strong>{ru?"Не все данные загружены":"Some data could not be loaded"}</strong><ul>{errors.map((e:any,i:number)=><li key={i}>{e.code||"DB"} — {e.message}</li>)}</ul></section>}
  <section className="grid" style={{marginTop:20}}>
   <Metric label={ru?"Поставщиков":"Suppliers"} value={sup.error?"—":suppliers.length}/>
   <Metric label={ru?"Заказов поставщикам":"Purchase orders"} value={po.error?"—":orders.length}/>
   <Metric label={ru?"С себестоимостью":"Products with cost"} value={pr.error?"—":products.filter((x:any)=>x.current_unit_cost!=null).length}/>
   <Metric label={ru?"С розничной ценой":"Products with price"} value={pr.error?"—":products.filter((x:any)=>x.sale_price!=null).length}/>
  </section>
  {!sup.error&&<SupplierForm lang={lang}/>}
  <h2 className="section-title">{ru?"Поставщики":"Suppliers"}</h2>
  <section className="panel table-wrap"><table className="table"><thead><tr><th>{ru?"Название":"Name"}</th><th>{ru?"Страна":"Country"}</th><th>Email</th><th>{ru?"Контакт":"Contact"}</th></tr></thead><tbody>
   {suppliers.map((x:any)=><tr key={x.id}><td>{x.name}</td><td>{x.country||"—"}</td><td>{x.email||"—"}</td><td>{x.contact||"—"}</td></tr>)}
   {!suppliers.length&&!sup.error&&<tr><td colSpan={4} className="muted">{ru?"Поставщиков пока нет":"No suppliers yet"}</td></tr>}
  </tbody></table></section>
  <h2 className="section-title">{ru?"Закупочные заказы":"Purchase orders"}</h2>
  <section className="panel table-wrap"><table className="table"><thead><tr><th>{ru?"Дата":"Created"}</th><th>{ru?"Поставщик":"Supplier"}</th><th>{ru?"Статус":"Status"}</th><th>{ru?"Валюта":"Currency"}</th><th>{ru?"Позиций":"Lines"}</th></tr></thead><tbody>
   {orders.map((x:any)=><tr key={x.id}><td>{new Date(x.created_at).toLocaleDateString(ru?"ru-RU":"en-GB")}</td><td>{x.suppliers?.name||"—"}</td><td>{x.status}</td><td>{x.currency}</td><td>{x.purchase_order_items?.length||0}</td></tr>)}
   {!orders.length&&!po.error&&<tr><td colSpan={5} className="muted">{ru?"Заказов пока нет":"No purchase orders yet"}</td></tr>}
  </tbody></table></section>
  <h2 className="section-title">{ru?"Себестоимость и цена":"Unit cost and retail price"}</h2>
  <section className="panel table-wrap"><table className="table"><thead><tr><th>SKU</th><th>{ru?"Себестоимость":"Unit cost"}</th><th>{ru?"Цена продажи":"Sale price"}</th><th>{ru?"Разница":"Gross difference"}</th></tr></thead><tbody>
   {products.map((x:any)=><tr key={x.id}><td>{x.sku}</td><td>{x.current_unit_cost==null?"—":x.current_unit_cost+" "+x.cost_currency}</td><td>{x.sale_price==null?"—":x.sale_price+" "+x.sale_currency}</td><td>{x.current_unit_cost==null||x.sale_price==null||x.cost_currency!==x.sale_currency?"—":(Number(x.sale_price)-Number(x.current_unit_cost)).toFixed(2)+" "+x.sale_currency}</td></tr>)}
   {!products.length&&!pr.error&&<tr><td colSpan={4} className="muted">—</td></tr>}
  </tbody></table></section>
  <p className="notice">{ru?"Создание заказов и приёмка с изменением остатков — следующий этап после проверки структуры закупочных таблиц.":"Purchase order creation and receiving into stock will follow after validating the existing procurement schema."}</p>
 </main>;
}
function Metric({label,value}:{label:string,value:number|string}){return <div className="panel"><div className="muted metric-label">{label}</div><div className="metric">{typeof value==="number"?value.toLocaleString():value}</div></div>}
