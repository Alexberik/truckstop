import { NextRequest,NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export const dynamic="force-dynamic";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!UUID.test(id))return NextResponse.json({error:"Invalid proposal ID"},{status:400});
 const supabase=await createSupabaseServerClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {data:profile,error:profileError}=await supabase.from("user_profiles").select("is_owner").eq("id",user.id).maybeSingle();
 if(profileError||!profile?.is_owner)return NextResponse.json({error:"Owner access required"},{status:403});
 let body:Record<string,unknown>;
 try{body=await request.json()}catch{return NextResponse.json({error:"Invalid JSON"},{status:400})}
 if(body.decision!=="approved"&&body.decision!=="rejected")return NextResponse.json({error:"Decision must be approved or rejected"},{status:400});
 const {data,error}=await supabase.rpc("owner_decide_ai_proposal",{p_proposal_id:id,p_decision:body.decision});
 if(error)return NextResponse.json({error:error.message,code:error.code},{status:409});
 if(data?.ok===false)return NextResponse.json({error:"Proposal expired and was marked as expired."},{status:409});
 return NextResponse.json({result:data},{headers:{"Cache-Control":"private, no-store"}});
}
