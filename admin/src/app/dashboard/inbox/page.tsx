import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import AdminNav from "@/components/admin-nav";
import WhatsAppChannelSetup from "./whatsapp-channel-setup";
import MessageComposer from "./message-composer";
import ConversationStatus from "./conversation-status";

export const dynamic = "force-dynamic";

export default async function InboxPage({searchParams}:{searchParams:Promise<{lang?:string;conversation?:string}>}) {
 const q=await searchParams,lang=q.lang==="ru"?"ru":"en",ru=lang==="ru",s=await createSupabaseServerClient();
 const {data:{user}}=await s.auth.getUser();if(!user)redirect("/login");
 const {data:profile,error:profileError}=await s.from("user_profiles").select("is_owner").eq("id",user.id).maybeSingle();
 if(profileError||!profile?.is_owner)return <main className="shell"><AdminNav lang={lang} active="inbox"/><section className="panel"><h1>{ru?"Доступ владельца не подтверждён":"Owner access could not be verified"}</h1></section></main>;

 const [channelResult,conversationResult]=await Promise.all([
  s.from("channels").select("id,channel_type,external_account_id,display_name,enabled").eq("channel_type","whatsapp").order("created_at",{ascending:false}).limit(1).maybeSingle(),
  s.from("conversations").select("id,customer_id,channel_id,language,status,last_message_at,created_at,customers(display_name),channels(channel_type,display_name,enabled)").order("last_message_at",{ascending:false,nullsFirst:false}).limit(100)
 ]);
 const channel=channelResult.data as any,conversations=(conversationResult.data||[]) as any[];
 const selected=conversations.find(x=>x.id===q.conversation)||null;
 let messages:any[]=[],contactValue:string|null=null,lastInboundAt:string|null=null;
 if(selected){
  const [messageResult,contactResult]=await Promise.all([
   s.from("messages").select("id,direction,sender_type,content,content_type,delivery_status,created_at,attachment_metadata").eq("conversation_id",selected.id).order("created_at",{ascending:true}).limit(300),
   s.from("customer_contacts").select("contact_value").eq("customer_id",selected.customer_id).eq("channel_type",selected.channels?.channel_type||"whatsapp").maybeSingle()
  ]);
  messages=messageResult.data||[];
  contactValue=contactResult.data?.contact_value||null;
  lastInboundAt=[...messages].reverse().find(x=>x.direction==="inbound")?.created_at||null;
 }
 const credentialsReady=Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY&&process.env.WHATSAPP_APP_SECRET&&process.env.WHATSAPP_VERIFY_TOKEN&&process.env.WHATSAPP_ACCESS_TOKEN&&process.env.WHATSAPP_PHONE_NUMBER_ID&&channel?.external_account_id===process.env.WHATSAPP_PHONE_NUMBER_ID);
 const fmt=(date:string|null)=>date?new Date(date).toLocaleString(ru?"ru-RU":"en-GB"):"—";
 return <main className="shell">
  <AdminNav lang={lang} active="inbox"/>
  <div className="page-heading"><div><div className="eyebrow">{ru?"ОБЩЕНИЕ С КЛИЕНТАМИ":"CUSTOMER COMMUNICATIONS"}</div><h1>{ru?"Входящие сообщения":"Customer inbox"}</h1><p className="muted">{ru?"Переписки, статусы и ответы из подключённых каналов.":"Conversations, statuses and replies from connected channels."}</p></div><span className="pill">{conversations.length} {ru?"диалогов":"conversations"}</span></div>
  {(channelResult.error||conversationResult.error)&&<section className="panel data-warning"><strong>{ru?"Ошибка загрузки данных":"Could not load inbox data"}</strong><p>{channelResult.error?.message||conversationResult.error?.message}</p></section>}
  <WhatsAppChannelSetup lang={lang} phoneNumberId={channel?.external_account_id||""} displayName={channel?.display_name||""} enabled={Boolean(channel?.enabled)} credentialsReady={credentialsReady}/>
  <section className="inbox-layout">
   <aside className="panel conversation-list">
    <div className="inbox-list-heading"><h2>{ru?"Диалоги":"Conversations"}</h2><span className="muted">{conversations.length}</span></div>
    {conversations.length===0?<p className="muted inbox-empty">{ru?"Новых обращений пока нет. После подключения WhatsApp входящие сообщения появятся здесь.":"No conversations yet. Once WhatsApp is connected, incoming messages will appear here."}</p>:
     conversations.map((item:any)=><Link key={item.id} href={`/dashboard/inbox?lang=${lang}&conversation=${item.id}`} className={selected?.id===item.id?"conversation-item selected":"conversation-item"}>
      <div className="conversation-item-top"><strong>{item.customers?.display_name||(ru?"Клиент":"Customer")}</strong><span className="pill">{item.status}</span></div>
      <div className="conversation-item-meta"><span>{item.channels?.display_name||item.channels?.channel_type||"—"}</span><span>{fmt(item.last_message_at)}</span></div>
      <div className="conversation-item-language">{(item.language||"—").toUpperCase()}</div>
     </Link>)}
   </aside>
   <section className="panel conversation-view">
    {!selected?<div className="inbox-empty-state"><div className="eyebrow">{ru?"ЦЕНТР СООБЩЕНИЙ":"MESSAGE CENTER"}</div><h2>{ru?"Выберите диалог":"Select a conversation"}</h2><p className="muted">{ru?"Выберите клиента слева, чтобы увидеть переписку и ответить.":"Choose a customer on the left to view the conversation and reply."}</p></div>:
     <>
      <header className="conversation-header"><div><div className="eyebrow">{(selected.channels?.channel_type||"channel").toUpperCase()}</div><h2>{selected.customers?.display_name||contactValue|| (ru?"Клиент":"Customer")}</h2><p className="muted">{contactValue||"—"} · {ru?"Последнее сообщение":"Last message"}: {fmt(selected.last_message_at)}</p></div><ConversationStatus lang={lang} id={selected.id} status={selected.status}/></header>
      <div className="message-thread">
       {messages.length===0?<p className="muted">{ru?"Сообщений пока нет.":"No messages yet."}</p>:messages.map((message:any)=><article key={message.id} className={message.direction==="outbound"?"message-bubble outbound":"message-bubble inbound"}>
        <div className="message-bubble-meta"><strong>{message.sender_type==="customer"?(ru?"Клиент":"Customer"):message.sender_type==="ai"?"AI":message.sender_type==="system"?"System":(ru?"Вы":"You")}</strong><span>{fmt(message.created_at)}</span></div>
        <p>{message.content||`[${message.content_type}]`}</p>
        {message.content_type!=="text"&&<small className="muted">{ru?"Вложение сохранено как метаданные; просмотр медиа будет добавлен отдельно.":"Attachment metadata stored; media preview will be added separately."}</small>}
        {message.delivery_status&&message.direction==="outbound"&&<small className="message-delivery">{message.delivery_status}</small>}
       </article>)}
      </div>
      <MessageComposer lang={lang} conversationId={selected.id} enabled={Boolean(selected.channels?.enabled&&credentialsReady)} channelType={selected.channels?.channel_type||""} lastInboundAt={lastInboundAt}/>
     </>}
   </section>
  </section>
  <p className="notice">{ru?"Ответы WhatsApp отправляются только в пределах 24-часового окна обслуживания. За его пределами нужен утверждённый шаблон.":"WhatsApp free-form replies are limited to the 24-hour customer-service window. Outside it, an approved template is required."}</p>
 </main>;
}
