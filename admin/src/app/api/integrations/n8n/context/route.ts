import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BODY=16*1024;

function verify(raw:string,request:NextRequest,secret:string){
 const ts=request.headers.get("x-truckstop-timestamp")||"";
 const sig=(request.headers.get("x-truckstop-signature")||"").replace(/^sha256=/i,"").toLowerCase();
 const seconds=Number(ts);
 if(!/^\d{10}$/.test(ts)||!Number.isFinite(seconds)||Math.abs(Date.now()/1000-seconds)>300||!/^[a-f0-9]{64}$/.test(sig))return false;
 const expected=createHmac("sha256",secret).update(ts+"."+raw,"utf8").digest();
 const supplied=Buffer.from(sig,"hex");
 return supplied.length===expected.length&&timingSafeEqual(supplied,expected);
}
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status,headers:{"Cache-Control":"no-store"}});

export async function POST(request:NextRequest){
 const secret=process.env.N8N_PROPOSAL_HMAC_SECRET;
 if(!secret||secret.length<32)return fail("Integration endpoint is not configured",503);
 const raw=await request.text();
 if(Buffer.byteLength(raw,"utf8")>MAX_BODY)return fail("Request body too large",413);
 if(!verify(raw,request,secret))return fail("Unauthorized integration request",401);
 let body:any;
 try{body=JSON.parse(raw)}catch{return fail("Invalid JSON")}
 if(!body||typeof body!=="object"||Array.isArray(body))return fail("JSON object required");
 const agentKey=typeof body.agent_key==="string"?body.agent_key.trim():"";
 const operation=typeof body.operation==="string"?body.operation:"";
 if(!/^[a-z0-9_-]{2,64}$/.test(agentKey))return fail("Invalid agent_key");
 const supabase=createSupabaseAdminClient();
 const {data:agent,error:agentError}=await supabase.from("ai_agents").select("agent_key,enabled").eq("agent_key",agentKey).maybeSingle();
 if(agentError)return fail("Could not verify AI agent",500);
 if(!agent?.enabled)return fail("AI agent is not enabled",403);

 try{
  if(operation==="customer.search"){
   const q=typeof body.query==="string"?body.query.trim().slice(0,120):"";
   if(q.length<2)return fail("Search query must contain at least 2 characters");
   const [byName,byContact]=await Promise.all([
    supabase.from("customers").select("id,display_name,preferred_language,notes,created_at").ilike("display_name","%"+q+"%").limit(10),
    supabase.from("customer_contacts").select("customer_id").ilike("contact_value","%"+q+"%").limit(10)
   ]);
   if(byName.error||byContact.error)return fail("Customer search failed",500);
   const ids=[...new Set([...(byName.data||[]).map(x=>x.id),...(byContact.data||[]).map(x=>x.customer_id)])].slice(0,10);
   if(!ids.length)return NextResponse.json({operation,customers:[]},{headers:{"Cache-Control":"no-store"}});
   const {data,error}=await supabase.from("customers").select("id,display_name,preferred_language,notes,created_at,customer_contacts(id,channel_type,contact_value,verified,marketing_consent_at)").in("id",ids).limit(10);
   if(error)return fail("Customer records could not be loaded",500);
   return NextResponse.json({operation,customers:data||[]},{headers:{"Cache-Control":"no-store"}});
  }
  if(operation==="customer.get"){
   const id=body.customer_id;
   if(typeof id!=="string"||!UUID.test(id))return fail("Valid customer_id is required");
   const {data,error}=await supabase.from("customers").select("id,display_name,preferred_language,notes,created_at,customer_contacts(id,channel_type,contact_value,verified,marketing_consent_at),orders(id,order_number,status,payment_status,total,currency,created_at,order_items(sku_snapshot,name_snapshot,quantity,unit_price,line_total))").eq("id",id).maybeSingle();
   if(error)return fail("Customer record could not be loaded",500);
   if(!data)return fail("Customer not found",404);
   return NextResponse.json({operation,customer:data},{headers:{"Cache-Control":"no-store"}});
  }
  if(operation==="order.get"){
   const id=typeof body.order_id==="string"?body.order_id:"";
   const number=body.order_number;
   if(!UUID.test(id)&&!(Number.isSafeInteger(Number(number))&&Number(number)>0))return fail("Provide order_id or positive order_number");
   let query=supabase.from("orders").select("id,order_number,customer_id,status,payment_status,currency,subtotal,discount,delivery_fee,total,customer_note,internal_note,created_at,order_items(sku_snapshot,name_snapshot,quantity,unit_price,line_total)");
   query=UUID.test(id)?query.eq("id",id):query.eq("order_number",Number(number));
   const {data,error}=await query.maybeSingle();
   if(error)return fail("Order could not be loaded",500);
   if(!data)return fail("Order not found",404);
   return NextResponse.json({operation,order:data},{headers:{"Cache-Control":"no-store"}});
  }
  if(operation==="inventory.low_stock"){
   const {data,error}=await supabase.from("products").select("id,sku,min_stock,product_translations(language,name),inventory_balances(on_hand,reserved,warehouses(name))").eq("status","active").limit(500);
   if(error)return fail("Inventory data could not be loaded",500);
   const rows=(data||[]).flatMap((p:any)=>(p.inventory_balances||[]).map((b:any)=>({product_id:p.id,sku:p.sku,name:p.product_translations?.find((x:any)=>x.language==="en")?.name||p.product_translations?.[0]?.name||p.sku,warehouse:b.warehouses?.name||"—",on_hand:b.on_hand,reserved:b.reserved,available:b.on_hand-b.reserved,min_stock:p.min_stock})).filter((b:any)=>b.available<=p.min_stock));
   return NextResponse.json({operation,items:rows.slice(0,100)},{headers:{"Cache-Control":"no-store"}});
  }
  if(operation==="product.search"){
   const q=typeof body.query==="string"?body.query.trim().slice(0,120):"";
   if(q.length<2)return fail("Search query must contain at least 2 characters");
   const {data:skuRows,error:skuError}=await supabase.from("products").select("id,sku,status,sale_price,sale_currency,voltage,min_stock,public_visible,product_translations(language,name,description),product_images(storage_path,is_primary,sort_order)").ilike("sku","%"+q+"%").limit(10);
   if(skuError)return fail("Product search failed",500);
   const {data:nameRows,error:nameError}=await supabase.from("product_translations").select("product_id").ilike("name","%"+q+"%").limit(10);
   if(nameError)return fail("Product search failed",500);
   const ids=[...new Set([...(skuRows||[]).map(x=>x.id),...(nameRows||[]).map(x=>x.product_id)])].slice(0,10);
   if(!ids.length)return NextResponse.json({operation,products:[]},{headers:{"Cache-Control":"no-store"}});
   const {data,error}=await supabase.from("products").select("id,sku,status,sale_price,sale_currency,voltage,min_stock,public_visible,product_translations(language,name,description),product_images(storage_path,is_primary,sort_order)").in("id",ids).limit(10);
   if(error)return fail("Product records could not be loaded",500);
   return NextResponse.json({operation,products:data||[]},{headers:{"Cache-Control":"no-store"}});
  }
  return fail("Unsupported context operation");
 }catch{return fail("Integration context lookup failed",500)}
}
