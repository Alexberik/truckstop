"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Supplier={id:string;name:string};
type Product={id:string;sku:string;name:string;current_unit_cost:number|string|null;cost_currency:string|null};
type Warehouse={id:string;name:string};
type OrderLine={id:string;product_id:string;quantity_ordered:number;received_quantity:number;unit_cost:number|string;product:{sku:string;product_translations:{language:string;name:string|null}[]|null}|null};
type PurchaseOrder={id:string;status:string;currency:string;expected_at:string|null;created_at:string;supplier:{name:string}|null;purchase_order_items:OrderLine[]};

export default function ProcurementActions({lang,suppliers,products,warehouses,orders}:{lang:string;suppliers:Supplier[];products:Product[];warehouses:Warehouse[];orders:PurchaseOrder[]}) {
 const ru=lang==="ru",t=(en:string,ruText:string)=>ru?ruText:en,router=useRouter();
 const [supplierId,setSupplierId]=useState(suppliers[0]?.id||""),[currency,setCurrency]=useState("GEL"),[expectedAt,setExpectedAt]=useState(""),[reference,setReference]=useState(""),[notes,setNotes]=useState("");
 const [lines,setLines]=useState([{productId:products[0]?.id||"",quantity:"1",unitCost:products[0]?.current_unit_cost==null||products[0]?.cost_currency!=="GEL"?"":String(products[0].current_unit_cost)}]);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
 function updateLine(index:number,patch:Partial<(typeof lines)[number]>) { setLines(current=>current.map((line,i)=>i===index?{...line,...patch}:line)); }
 function addLine(){const p=products[0];setLines(current=>[...current,{productId:p?.id||"",quantity:"1",unitCost:p?.current_unit_cost!=null&&p.cost_currency===currency?String(p.current_unit_cost):""}]);}
 async function createOrder(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setBusy(true);setMessage("");setError(false);
  try{
   const items=lines.map(line=>({productId:line.productId,quantity:Number(line.quantity),unitCost:Number(line.unitCost)}));
   if(items.some(x=>!x.productId||!Number.isInteger(x.quantity)||x.quantity<1||!Number.isFinite(x.unitCost)||x.unitCost<0)) throw new Error(t("Check each product, quantity and unit cost.","Проверьте товар, количество и закупочную цену в каждой строке."));
   const response=await fetch("/api/admin/procurement/orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({supplierId,currency,expectedAt:expectedAt||null,supplierReference:reference,notes,items})});
   const payload=await response.json();if(!response.ok)throw new Error(payload.error||t("Could not create purchase order.","Не удалось создать заказ."));
   setMessage(t("Purchase order created and marked as ordered.","Заказ создан со статусом «Заказан»."));
   setReference("");setNotes("");setExpectedAt("");router.refresh();
  }catch(e){setError(true);setMessage(e instanceof Error?e.message:t("Request failed.","Ошибка запроса."));}
  finally{setBusy(false);}
 }
 return <section className="procurement-workflow">
  <section className="panel" style={{marginTop:20}}>
   <h2>{t("Create purchase order","Создать заказ поставщику")}</h2>
   {suppliers.length===0||products.length===0?<p className="notice">{t("Add at least one supplier and make sure products are loaded before creating an order.","Сначала добавьте поставщика и убедитесь, что каталог товаров загружен.")}</p>:
   <form className="adjustment-form" onSubmit={createOrder}>
    <label>{t("Supplier","Поставщик")}<select className="input" value={supplierId} onChange={e=>setSupplierId(e.target.value)} required>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    <label>{t("Currency","Валюта")}<select className="input" value={currency} onChange={e=>{const next=e.target.value;setCurrency(next);setLines(current=>current.map(line=>{const p=products.find(x=>x.id===line.productId);return {...line,unitCost:p?.current_unit_cost!=null&&p.cost_currency===next?String(p.current_unit_cost):""};}));}}><option>GEL</option><option>USD</option><option>EUR</option></select></label>
    <label>{t("Expected delivery","Ожидаемая поставка")}<input className="input" type="date" value={expectedAt} onChange={e=>setExpectedAt(e.target.value)}/></label>
    <label>{t("Supplier reference","Номер заказа поставщика")}<input className="input" value={reference} onChange={e=>setReference(e.target.value)} maxLength={160}/></label>
    <div className="procurement-lines">
     <div className="procurement-lines-heading"><strong>{t("Order items","Позиции заказа")}</strong><button className="pill" type="button" onClick={addLine}>{t("+ Add line","+ Добавить позицию")}</button></div>
     {lines.map((line,index)=><div className="procurement-line" key={index}>
      <label>{t("Product","Товар")}<select className="input" value={line.productId} onChange={e=>{const p=products.find(x=>x.id===e.target.value);updateLine(index,{productId:e.target.value,unitCost:p?.current_unit_cost!=null&&p.cost_currency===currency?String(p.current_unit_cost):""});}} required>{products.map(p=><option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}</select></label>
      <label>{t("Quantity","Количество")}<input className="input" type="number" min="1" max="100000" step="1" value={line.quantity} onChange={e=>updateLine(index,{quantity:e.target.value})} required/></label>
      <label>{t("Unit cost","Закупочная цена")}<input className="input" type="number" min="0" step="0.0001" value={line.unitCost} onChange={e=>updateLine(index,{unitCost:e.target.value})} required/></label>
      <button className="pill remove-line" type="button" disabled={lines.length===1} onClick={()=>setLines(current=>current.filter((_,i)=>i!==index))}>{t("Remove","Удалить")}</button>
     </div>)}
    </div>
    <label className="procurement-notes">{t("Internal note","Внутренний комментарий")}<textarea className="input" rows={2} value={notes} onChange={e=>setNotes(e.target.value)} maxLength={2000}/></label>
    <button className="button" disabled={busy||!supplierId||!products.length}>{busy?t("Creating…","Создание…"):t("Create order","Создать заказ")}</button>
    {message&&<p className={error?"notice":"success"} role="status">{message}</p>}
   </form>}
  </section>
  <h2 className="section-title">{t("Purchase orders & receiving","Заказы и приёмка")}</h2>
  {orders.length===0?<section className="panel muted">{t("No purchase orders yet.","Заказов пока нет.")}</section>:
   <div className="procurement-order-list">{orders.map(order=><article className="panel procurement-order" key={order.id}>
    <div className="procurement-order-heading"><div><div className="eyebrow">{t("Purchase order","Заказ поставщику")}</div><h3>{order.supplier?.name||t("Supplier","Поставщик")}</h3><p className="muted">{new Date(order.created_at).toLocaleDateString(ru?"ru-RU":"en-GB")} · {order.expected_at? t("Expected","Ожидается")+": "+order.expected_at:t("No delivery date","Без даты поставки")} · {order.currency}</p></div><span className="pill">{statusLabel(order.status,ru)}</span></div>
    <div className="table-wrap"><table className="table"><thead><tr><th>SKU</th><th>{t("Product","Товар")}</th><th>{t("Ordered","Заказано")}</th><th>{t("Received","Принято")}</th><th>{t("Unit cost","Цена за ед.")}</th></tr></thead><tbody>{order.purchase_order_items.map(item=><tr key={item.id}><td>{item.product?.sku||"—"}</td><td>{item.product?.product_translations?.find(x=>x.language===lang)?.name||item.product?.product_translations?.[0]?.name||"—"}</td><td>{item.quantity_ordered}</td><td>{item.received_quantity}</td><td>{Number(item.unit_cost).toFixed(4)} {order.currency}</td></tr>)}</tbody></table></div>
    {order.status==="ordered"||order.status==="partially_received"?<ReceiptForm key={order.id+":"+order.purchase_order_items.map(x=>x.received_quantity).join(",")} orderId={order.id} items={order.purchase_order_items.map(item=>({id:item.id,sku:item.product?.sku||"",name:item.product?.product_translations?.find(x=>x.language===lang)?.name||item.product?.product_translations?.[0]?.name||"",remaining:item.quantity_ordered-item.received_quantity}))} warehouses={warehouses} lang={lang}/>:null}
   </article>)}</div>}
 </section>;
}

function ReceiptForm({orderId,items,warehouses,lang}:{orderId:string;items:{id:string;sku:string;name:string;remaining:number}[];warehouses:Warehouse[];lang:string}){
 const ru=lang==="ru",t=(en:string,ruText:string)=>ru?ruText:en,router=useRouter();
 const open=items.filter(x=>x.remaining>0);
 const [warehouseId,setWarehouseId]=useState(warehouses[0]?.id||""),[note,setNote]=useState(""),[quantities,setQuantities]=useState<Record<string,string>>(()=>Object.fromEntries(open.map(x=>[x.id,String(x.remaining)])));
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
 async function receive(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setBusy(true);setMessage("");setError(false);
  try{
   const selected=open.map(x=>({purchaseOrderItemId:x.id,quantityReceived:Number(quantities[x.id]||0)})).filter(x=>x.quantityReceived>0);
   if(!selected.length||selected.some(x=>!Number.isInteger(x.quantityReceived)||x.quantityReceived<1))throw new Error(t("Enter at least one positive received quantity.","Укажите хотя бы одно положительное количество."));
   const response=await fetch("/api/admin/procurement/orders/"+orderId+"/receive",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({warehouseId,items:selected,note,idempotencyKey:crypto.randomUUID()})});
   const payload=await response.json();if(!response.ok)throw new Error(payload.error||t("Could not post goods receipt.","Не удалось провести приёмку."));
   setMessage(t("Receipt posted. Stock and unit costs updated.","Приёмка проведена. Остатки и себестоимость обновлены."));setNote("");router.refresh();
  }catch(e){setError(true);setMessage(e instanceof Error?e.message:t("Request failed.","Ошибка запроса."));}
  finally{setBusy(false);}
 }
 if(open.length===0)return null;
 return <form className="receipt-form" onSubmit={receive}>
  <h4>{t("Receive goods","Принять товар")}</h4>
  {warehouses.length===0?<p className="notice">{t("No warehouse found. Apply inventory migration 004 first.","Склад не найден. Сначала примените миграцию склада 004.")}</p>:<>
   <div className="receipt-fields"><label>{t("Warehouse","Склад")}<select className="input" value={warehouseId} onChange={e=>setWarehouseId(e.target.value)}>{warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label><label>{t("Receipt note","Комментарий к приёмке")}<input className="input" value={note} onChange={e=>setNote(e.target.value)} minLength={3} maxLength={500} required placeholder={t("Supplier delivery / invoice","Поставка поставщика / накладная")}/></label></div>
   <div className="receipt-quantities">{open.map(item=><label key={item.id}><span>{item.sku} — {item.name} <small>{t("remaining","осталось")}: {item.remaining}</small></span><input className="input" type="number" min="0" max={item.remaining} step="1" value={quantities[item.id]||"0"} onChange={e=>setQuantities(current=>({...current,[item.id]:e.target.value}))}/></label>)}</div>
   <button className="button" disabled={busy||!warehouseId}>{busy?t("Posting…","Проведение…"):t("Post receipt & update stock","Провести приёмку и обновить склад")}</button>
  </>}
  {message&&<p className={error?"notice":"success"} role="status">{message}</p>}
 </form>;
}
function statusLabel(status:string,ru:boolean){const map:Record<string,[string,string]>={draft:["Draft","Черновик"],pending_approval:["Pending approval","Ожидает согласования"],approved:["Approved","Согласован"],ordered:["Ordered","Заказан"],partially_received:["Partially received","Частично принят"],received:["Received","Принят"],cancelled:["Cancelled","Отменён"]};const pair=map[status]||[status,status];return pair[ru?1:0];}
