import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import AdminNav from "@/components/admin-nav";
import SupplierForm from "./supplier-form";
import ProcurementActions from "./procurement-actions";

export const dynamic = "force-dynamic";

export default async function ProcurementPage({searchParams}:{searchParams:Promise<{lang?:string}>}) {
 const q=await searchParams,lang=q.lang==="ru"?"ru":"en",ru=lang==="ru",s=await createSupabaseServerClient();
 const {data:{user}}=await s.auth.getUser();if(!user)redirect("/login");
 const {data:profile,error:profileError}=await s.from("user_profiles").select("is_owner").eq("id",user.id).maybeSingle();
 if(profileError||!profile?.is_owner)return <main className="shell"><AdminNav lang={lang} active="procurement"/><section className="panel"><h1>{ru?"Доступ владельца не подтверждён":"Owner access could not be verified"}</h1><p className="muted">{profileError?.message||"Owner only"}</p></section></main>;

 const [sup,po,pr,wh]=await Promise.all([
  s.from("suppliers").select("id,name,country,email,contact").order("name"),
  s.from("purchase_orders").select("id,status,currency,expected_at,created_at,supplier:suppliers(name),purchase_order_items(id,product_id,quantity_ordered,received_quantity,unit_cost,product:products(sku,product_translations(language,name)))").order("created_at",{ascending:false}).limit(100),
  s.from("products").select("id,sku,current_unit_cost,cost_currency,sale_price,sale_currency,product_translations(language,name)").order("sku").limit(500),
  s.from("warehouses").select("id,name").order("name")
 ]);
 const suppliers=sup.data||[],orders=po.data||[],products=pr.data||[],warehouses=wh.data||[];
 const errors=[sup.error,po.error,pr.error,wh.error].filter(Boolean);
 const actionProducts=products.map((x:any)=>({id:x.id,sku:x.sku,current_unit_cost:x.current_unit_cost,cost_currency:x.cost_currency,name:x.product_translations?.find((t:any)=>t.language===lang)?.name||x.product_translations?.[0]?.name||x.sku}));
 return <main className="shell"><AdminNav lang={lang} active="procurement"/>
  <div className="page-heading"><div><div className="eyebrow">{ru?"ПОСТАВЩИКИ И ЗАКУПКИ":"SUPPLIERS & PURCHASING"}</div><h1>{ru?"Закупки и цены":"Procurement & pricing"}</h1><p className="muted">{ru?"Поставщики, заказы, приёмка и себестоимость.":"Suppliers, purchase orders, goods receiving and unit costs."}</p></div></div>
  {errors.length>0&&<section className="panel data-warning" style={{marginTop:18}}><strong>{ru?"Не все данные загружены":"Some data could not be loaded"}</strong><ul>{errors.map((e:any,i:number)=><li key={i}>{e.code||"DB"} — {e.message}</li>)}</ul></section>}
  <section className="grid" style={{marginTop:20}}>
   <Metric label={ru?"Поставщиков":"Suppliers"} value={sup.error?"—":suppliers.length}/>
   <Metric label={ru?"Заказов поставщикам":"Purchase orders"} value={po.error?"—":orders.length}/>
   <Metric label={ru?"С себестоимостью":"Products with cost"} value={pr.error?"—":products.filter((x:any)=>x.current_unit_cost!=null).length}/>
   <Metric label={ru?"С розничной ценой":"Products with price"} value={pr.error?"—":products.filter((x:any)=>x.sale_price!=null).length}/>
  </section>
  {!sup.error&&<SupplierForm lang={lang}/>}
  {!sup.error&&!pr.error&&!wh.error&&!po.error&&<ProcurementActions lang={lang} suppliers={suppliers} products={actionProducts} warehouses={warehouses} orders={orders as any}/>}
  <h2 className="section-title">{ru?"Поставщики":"Suppliers"}</h2>
  <section className="panel table-wrap"><table className="table"><thead><tr><th>{ru?"Название":"Name"}</th><th>{ru?"Страна":"Country"}</th><th>Email</th><th>{ru?"Контакт":"Contact"}</th></tr></thead><tbody>
   {suppliers.map((x:any)=><tr key={x.id}><td>{x.name}</td><td>{x.country||"—"}</td><td>{x.email||"—"}</td><td>{x.contact||"—"}</td></tr>)}
   {!suppliers.length&&!sup.error&&<tr><td colSpan={4} className="muted">{ru?"Поставщиков пока нет":"No suppliers yet"}</td></tr>}
  </tbody></table></section>
  <h2 className="section-title">{ru?"Себестоимость и цена":"Unit cost and retail price"}</h2>
  <section className="panel table-wrap"><table className="table"><thead><tr><th>SKU</th><th>{ru?"Себестоимость":"Unit cost"}</th><th>{ru?"Цена продажи":"Sale price"}</th><th>{ru?"Разница":"Gross difference"}</th></tr></thead><tbody>
   {products.map((x:any)=><tr key={x.id}><td>{x.sku}</td><td>{x.current_unit_cost==null?"—":x.current_unit_cost+" "+x.cost_currency}</td><td>{x.sale_price==null?"—":x.sale_price+" "+x.sale_currency}</td><td>{x.current_unit_cost==null||x.sale_price==null||x.cost_currency!==x.sale_currency?"—":(Number(x.sale_price)-Number(x.current_unit_cost)).toFixed(2)+" "+x.sale_currency}</td></tr>)}
   {!products.length&&!pr.error&&<tr><td colSpan={4} className="muted">—</td></tr>}
  </tbody></table></section>
 </main>;
}
function Metric({label,value}:{label:string,value:number|string}){return <div className="panel"><div className="muted metric-label">{label}</div><div className="metric">{typeof value==="number"?value.toLocaleString():value}</div></div>}
