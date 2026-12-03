import {redirect} from "next/navigation";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import ProductsTable from "./products-table";
import AdminNav from "@/components/admin-nav";

export const dynamic = "force-dynamic";

type ProductRow = {
  id: string; sku: string; status: string | null; sale_price: number | string | null;
  sale_currency: string | null; min_stock: number | null; voltage: string | null;
  storefront_stock_status: string | null; public_visible: boolean | null;
  product_translations: { language: string; name: string | null }[] | null;
  product_images: { id: string; storage_path: string; sort_order: number; is_primary: boolean }[] | null;
};

export default async function Page({searchParams}:{searchParams:Promise<{lang?:string}>}) {
  const q=await searchParams, lang=q.lang==="ru"?"ru":"en", ru=lang==="ru";
  const s=await createSupabaseServerClient(), {data:{user}}=await s.auth.getUser();
  if(!user) redirect("/login");
  const {data:profile}=await s.from("user_profiles").select("is_owner").eq("id",user.id).maybeSingle();
  if(!profile?.is_owner) return <main className="shell"><AdminNav lang={lang} active="products"/>Owner only</main>;

  const {data,error}=await s.from("products")
    .select("id,sku,status,sale_price,sale_currency,min_stock,voltage,storefront_stock_status,public_visible,product_translations(language,name),product_images(id,storage_path,sort_order,is_primary)")
    .order("sku").limit(500);

  const products=(data||[] as unknown as ProductRow[]).map((raw:any)=>{
    const p=raw as ProductRow;
    const images=[...(p.product_images||[])]
      .sort((a,b)=>Number(b.is_primary)-Number(a.is_primary)||a.sort_order-b.sort_order)
      .map(image=>({id:image.id,storagePath:image.storage_path,url:/^https?:\/\//i.test(image.storage_path)?image.storage_path:s.storage.from("product-images").getPublicUrl(image.storage_path).data.publicUrl,isPrimary:image.is_primary,sortOrder:image.sort_order}));
    return {...p,images};
  });

  return <main className="shell">
    <AdminNav lang={lang} active="products"/>
    <div className="page-heading">
      <div><div className="eyebrow">{ru?"Управление каталогом":"Catalog management"}</div>
        <h1>{ru?"Товары":"Products"}</h1>
        <p className="muted">{ru?"Каталог Supabase, крупные фото, поиск и редактирование.":"Live Supabase catalog with large product photos, search and editing."}</p>
      </div>
      <div className="panel"><div className="muted">{ru?"Загружено записей":"Loaded records"}</div><div className="metric">{error?"—":products.length}</div></div>
    </div>
    {error&&<section className="panel notice">{error.code} — {error.message}</section>}
    {!error&&<section className="panel" style={{marginTop:22}}><ProductsTable products={products} lang={lang}/></section>}
  </main>;
}
