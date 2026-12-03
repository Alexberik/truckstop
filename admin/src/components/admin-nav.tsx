import Link from "next/link";
export default function AdminNav({lang="en",active}:{lang?:"en"|"ru";active:string}) {
  const ru=lang==="ru";
  const links=[
    ["/dashboard",ru?"Обзор":"Overview","overview"],
    ["/dashboard/orders",ru?"Заказы":"Orders","orders"],
    ["/dashboard/customers",ru?"Клиенты":"Customers","customers"],
    ["/dashboard/products",ru?"Товары":"Products","products"],
    ["/dashboard/inventory",ru?"Склад":"Inventory","inventory"],
    ["/dashboard/inbox",ru?"Сообщения":"Inbox","inbox"],
    ["/dashboard/audit",ru?"Журнал действий":"Audit log","audit"],
    ["/dashboard/ai",ru?"AI-подтверждения":"AI approvals","ai"],
    ["/dashboard/procurement",ru?"Закупки и цены":"Procurement & pricing","procurement"],
    ["/dashboard/vehicles",ru?"Техника":"Vehicles","vehicles"],
    ["/dashboard/jobs",ru?"Вакансии":"Jobs","jobs"],
    ["/dashboard/hub",ru?"Hub":"Hub","hub"],
    ["/dashboard/models",ru?"Модели техники":"Vehicle models","models"]
  ];
  return <header className="topbar"><div><div className="eyebrow">Truck Stop · Owner control center</div><div className="brand">TRUCK <span>STOP</span> ADMIN</div></div>
    <nav className="admin-nav">{links.map(([href,label,key])=><Link key={key} className={active===key?"pill active-nav":"pill"} href={href+"?lang="+lang}>{label}</Link>)}
      <span className="lang-switch"><Link href="?lang=en">EN</Link>/<Link href="?lang=ru">RU</Link></span></nav></header>;
}
