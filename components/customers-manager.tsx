"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Users, Search, RefreshCw, ShoppingBag, CalendarDays, Coins, Mail, Phone, X, UserRound, AlertCircle } from "lucide-react";

type Customer = {
  key: string;
  name: string;
  email: string;
  phone: string;
  orderCount: number;
  spend: number;
  reservationCount: number;
  lastActivity: string | null;
  points: number;
  sources: string[];
};
type OrderRow = { id:string; customer_name:string|null; phone:string|null; email:string|null; total_kobo:number|null; created_at:string };
type ReservationRow = { id:string; customer_name:string; phone:string; email:string|null; reservation_date:string; created_at:string };
type LoyaltyRow = { id:string; user_id:string|null; customer_name:string; customer_email:string|null; customer_phone:string|null; points_balance:number };

const money=(value:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(value||0);
const normal=(value:string|null|undefined)=>String(value||"").trim();
const keyFor=(email:string,phone:string,name:string)=>email.toLowerCase()||phone.replace(/\\D/g,"")||name.toLowerCase();

export default function CustomersManager(){
 const [customers,setCustomers]=useState<Customer[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [query,setQuery]=useState("");
 const [selected,setSelected]=useState<Customer|null>(null);
 const [lastUpdated,setLastUpdated]=useState<Date|null>(null);

 const load=useCallback(async()=>{
  if(!supabase){setError("Supabase is not configured.");setLoading(false);return;}
  setLoading(true);setError("");
  const [ordersResult,reservationsResult,loyaltyResult]=await Promise.all([
   supabase.from("orders").select("id,customer_name,phone,email,total_kobo,created_at").order("created_at",{ascending:false}).limit(2000),
   supabase.from("reservations").select("id,customer_name,phone,email,reservation_date,created_at").order("created_at",{ascending:false}).limit(2000),
   supabase.from("loyalty_accounts").select("id,user_id,customer_name,customer_email,customer_phone,points_balance").limit(2000)
  ]);
  const staffResult=await supabase.rpc("get_restaurant_staff_user_ids");\n  const failures=[ordersResult.error,reservationsResult.error,loyaltyResult.error,staffResult.error].filter(Boolean);\n  const staffIds=new Set<string>((staffResult.data||[]).map((row:any)=>typeof row==="string"?row:row.user_id).filter(Boolean));
  const map=new Map<string,Customer>();
  const get=(name:string,email:string,phone:string)=>{
   const key=keyFor(email,phone,name)||"unknown";
   let c=map.get(key);
   if(!c){c={key,name:name||"Guest",email,phone,orderCount:0,spend:0,reservationCount:0,lastActivity:null,points:0,sources:[]};map.set(key,c);}
   if(!c.name&&name)c.name=name;if(!c.email&&email)c.email=email;if(!c.phone&&phone)c.phone=phone;
   return c;
  };
  for(const row of (ordersResult.data||[]) as OrderRow[]){
   const c=get(normal(row.customer_name),normal(row.email),normal(row.phone));
   c.orderCount++;c.spend+=Number(row.total_kobo||0)/100;c.sources.push("Order");
   if(!c.lastActivity||new Date(row.created_at)>new Date(c.lastActivity))c.lastActivity=row.created_at;
  }
  for(const row of (reservationsResult.data||[]) as ReservationRow[]){
   const c=get(normal(row.customer_name),normal(row.email),normal(row.phone));
   c.reservationCount++;c.sources.push("Reservation");
   const activity=row.created_at||row.reservation_date;
   if(activity&&(!c.lastActivity||new Date(activity)>new Date(c.lastActivity)))c.lastActivity=activity;
  }
  for(const row of (loyaltyResult.data||[]) as LoyaltyRow[]){
   if(row.user_id && staffIds.has(row.user_id)) continue;
   const c=get(normal(row.customer_name),normal(row.customer_email),normal(row.customer_phone));
   c.points=Number(row.points_balance||0);c.sources.push("Loyalty");
  }
  setCustomers(Array.from(map.values()).sort((a,b)=>(b.lastActivity?new Date(b.lastActivity).getTime():0)-(a.lastActivity?new Date(a.lastActivity).getTime():0)));
  if(failures.length)setError("Some customer sources could not be loaded: "+failures.map(e=>e?.message).join(" · "));
  setLastUpdated(new Date());setLoading(false);
 },[]);
 useEffect(()=>{void load();},[load]);
 const visible=useMemo(()=>customers.filter(c=>[c.name,c.email,c.phone].join(" ").toLowerCase().includes(query.toLowerCase())),[customers,query]);
 const totalOrders=customers.reduce((n,c)=>n+c.orderCount,0);
 const totalSpend=customers.reduce((n,c)=>n+c.spend,0);
 const loyaltyCount=customers.filter(c=>c.points>0).length;
 return <section className="mt-8 space-y-5">
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   {[{label:"CUSTOMER PROFILES",value:customers.length,note:"Unique guests found",icon:Users},{label:"ORDERS RECORDED",value:totalOrders,note:"Across customer profiles",icon:ShoppingBag},{label:"CUSTOMER SPEND",value:money(totalSpend),note:"From recorded orders",icon:Coins},{label:"LOYALTY BALANCES",value:loyaltyCount,note:"Customers with points",icon:UserRound}].map(x=>{const Icon=x.icon;return <article key={x.label} className="border border-white/[.09] bg-[#151310] p-5"><div className="flex items-center justify-between"><span className="text-[9px] font-bold tracking-[.16em] text-white/40">{x.label}</span><Icon size={16} className="text-[#c8a66a]"/></div><p className="mt-5 font-serif text-2xl">{x.value}</p><p className="mt-2 text-[10px] text-white/35">{x.note}</p></article>})}
  </div>
  {error&&<div className="flex gap-3 border border-amber-400/25 bg-amber-400/[.06] p-4 text-xs text-amber-100"><AlertCircle size={16} className="shrink-0"/><div><p className="font-semibold">Some records may be missing</p><p className="mt-1 break-words text-amber-100/70">{error}</p></div></div>}
  <div className="border border-white/[.09] bg-[#151310]">
   <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.07] px-5 py-4"><div><p className="text-sm font-semibold">Customer directory</p><p className="mt-1 text-[10px] text-white/40">Combined from guest orders, reservations and loyalty accounts. Restaurant staff accounts are excluded.</p></div><button onClick={()=>void load()} disabled={loading} className="flex items-center gap-2 border border-[#c8a66a]/30 px-3 py-2 text-[10px] font-bold tracking-widest text-[#e0c18a] disabled:opacity-50"><RefreshCw size={13} className={loading?"animate-spin":""}/> REFRESH</button></div>
   <div className="flex flex-wrap items-center justify-between gap-3 p-4"><p className="text-[10px] text-white/40">{visible.length} customer{visible.length===1?"":"s"}</p><label className="flex items-center gap-2 border border-white/10 px-3 py-2 text-white/40"><Search size={13}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, email or phone…" className="w-52 bg-transparent text-[10px] text-white outline-none placeholder:text-white/30"/></label></div>
   {loading&&customers.length===0?<div className="py-16 text-center text-xs text-white/40">Loading customer records…</div>:visible.length===0?<div className="flex min-h-52 flex-col items-center justify-center px-6 text-center"><Users size={28} className="text-[#c8a66a]"/><p className="mt-4 font-serif text-2xl">{customers.length?"No matching customers":"No customer records yet"}</p><p className="mt-2 max-w-md text-xs leading-6 text-white/40">{customers.length?"Try another search.":"Customers will appear here when an order, reservation or loyalty account is recorded."}</p></div>:<div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left"><thead className="bg-white/[.025] text-[9px] tracking-widest text-white/35"><tr><th className="px-5 py-3">CUSTOMER</th><th className="px-4 py-3">CONTACT</th><th className="px-4 py-3">ORDERS</th><th className="px-4 py-3">TOTAL SPEND</th><th className="px-4 py-3">LOYALTY POINTS</th><th className="px-4 py-3">LAST ACTIVITY</th><th className="px-4 py-3"></th></tr></thead><tbody>{visible.map(c=><tr key={c.key} className="border-t border-white/[.06] text-xs hover:bg-white/[.02]"><td className="px-5 py-4"><p className="font-semibold">{c.name}</p><p className="mt-1 text-[9px] text-white/35">{c.reservationCount} reservation{c.reservationCount===1?"":"s"}</p></td><td className="px-4 py-4 text-[10px] text-white/55">{c.email||"—"}<p className="mt-1">{c.phone||"—"}</p></td><td className="px-4 py-4 tabular-nums">{c.orderCount}</td><td className="px-4 py-4 text-[#e0c18a]">{money(c.spend)}</td><td className="px-4 py-4 tabular-nums">{c.points.toLocaleString()}</td><td className="px-4 py-4 text-[10px] text-white/45">{c.lastActivity?new Date(c.lastActivity).toLocaleDateString("en-NG"):"—"}</td><td className="px-4 py-4"><button onClick={()=>setSelected(c)} className="border border-white/15 px-3 py-2 text-[9px] text-white/60 hover:border-[#c8a66a]/50">VIEW</button></td></tr>)}</tbody></table></div>}
   {lastUpdated&&<p className="px-5 pb-4 text-[9px] text-white/30">Last refreshed {lastUpdated.toLocaleTimeString("en-NG")}</p>}
  </div>
  {selected&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"><div className="w-full max-w-lg border border-[#c8a66a]/30 bg-[#171512] p-5"><div className="flex items-center justify-between"><div><p className="text-[9px] font-bold tracking-widest text-[#c8a66a]">CUSTOMER PROFILE</p><h2 className="mt-2 font-serif text-2xl">{selected.name}</h2></div><button onClick={()=>setSelected(null)} aria-label="Close customer profile"><X size={18}/></button></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="border border-white/10 p-3"><p className="text-[9px] tracking-widest text-white/35">ORDERS</p><p className="mt-1 text-xl">{selected.orderCount}</p></div><div className="border border-white/10 p-3"><p className="text-[9px] tracking-widest text-white/35">TOTAL SPEND</p><p className="mt-1 text-xl text-[#e0c18a]">{money(selected.spend)}</p></div><div className="border border-white/10 p-3"><p className="text-[9px] tracking-widest text-white/35">RESERVATIONS</p><p className="mt-1 text-xl">{selected.reservationCount}</p></div><div className="border border-white/10 p-3"><p className="text-[9px] tracking-widest text-white/35">LOYALTY POINTS</p><p className="mt-1 text-xl">{selected.points.toLocaleString()}</p></div></div><div className="mt-5 space-y-3 border-t border-white/10 pt-4 text-xs text-white/65">{selected.email&&<p className="flex items-center gap-2"><Mail size={14} className="text-[#c8a66a]"/>{selected.email}</p>}{selected.phone&&<p className="flex items-center gap-2"><Phone size={14} className="text-[#c8a66a]"/>{selected.phone}</p>}<p className="flex items-center gap-2"><CalendarDays size={14} className="text-[#c8a66a]"/>Last activity: {selected.lastActivity?new Date(selected.lastActivity).toLocaleString("en-NG"):"Not recorded"}</p></div><button onClick={()=>setSelected(null)} className="mt-5 w-full border border-white/15 px-4 py-3 text-[10px] font-bold tracking-widest text-white/65">CLOSE PROFILE</button></div></div>}
 </section>;
}
