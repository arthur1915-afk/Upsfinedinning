"use client";

import { useEffect,useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AdminMenuManager from "@/components/admin-menu-manager";
import KitchenOrdersManager from "@/components/kitchen-orders-manager";
import LoyaltyRewardsManager from "@/components/loyalty-rewards-manager";
import CustomersManager from "@/components/customers-manager";
import { ClipboardList,UtensilsCrossed,CalendarDays,PanelsTopLeft,Users,Images,Gift,BarChart3,Settings,LogOut,ShieldCheck } from "lucide-react";

const sections=[
 {id:"orders",label:"Orders",icon:ClipboardList},
 {id:"menu",label:"Menu management",icon:UtensilsCrossed},
 {id:"reservations",label:"Reservations",icon:CalendarDays},
 {id:"events",label:"Events & experiences",icon:PanelsTopLeft},
 {id:"customers",label:"Customers",icon:Users},
 {id:"gallery",label:"Gallery",icon:Images},
 {id:"loyalty",label:"Loyalty & rewards",icon:Gift},
 {id:"reports",label:"Sales reports",icon:BarChart3},
 {id:"settings",label:"Settings",icon:Settings}
] as const;
type Section=typeof sections[number]["id"];
type Permissions=Record<string,{view?:boolean;edit?:boolean}>;

export default function StaffPortalPage(){
 const router=useRouter();
 const [checking,setChecking]=useState(true);
 const [name,setName]=useState("Staff");
 const [permissions,setPermissions]=useState<Permissions>({});
 const [section,setSection]=useState<Section|null>(null);
 const [error,setError]=useState("");
 useEffect(()=>{let live=true;(async()=>{
   if(!supabase){router.replace("/admin");return;}
   const {data:{session}}=await supabase.auth.getSession();
   if(!session?.user){router.replace("/admin");return;}
   const {data:admin,error:adminError}=await supabase.from("admin_users").select("username,role,is_active,permissions").eq("user_id",session.user.id).maybeSingle();
   if(!live)return;
   if(adminError||!admin||admin.role!=="staff"||!admin.is_active){await supabase.auth.signOut();router.replace("/admin");return;}
   const grants=(admin.permissions||{}) as Permissions;
   setName(admin.username||"Staff");
   setPermissions(grants);
   const first=sections.find(item=>grants[item.id]?.view||grants[item.id]?.edit);
   if(first)setSection(first.id);
   setChecking(false);
 })().catch(e=>{if(live){setError(e instanceof Error?e.message:"Unable to verify staff access.");setChecking(false);}});return()=>{live=false;};},[router]);
 async function signOut(){await supabase?.auth.signOut();router.replace("/admin");}
 if(checking)return <main className="flex min-h-screen items-center justify-center bg-[#0c0b0a] text-xs tracking-widest text-[#c8a66a]">VERIFYING STAFF ACCESS…</main>;
 const allowed=sections.filter(item=>permissions[item.id]?.view||permissions[item.id]?.edit);
 const current=sections.find(item=>item.id===section);
 return <main className="min-h-screen bg-[#0c0b0a] text-[#f4f0e8]">
  <aside className="fixed inset-y-0 left-0 hidden w-[250px] flex-col border-r border-white/10 bg-[#11100e] md:flex">
   <div className="border-b border-white/10 px-6 py-6"><p className="font-serif text-xl tracking-widest">UP’S</p><p className="mt-1 text-[9px] tracking-[.25em] text-[#c8a66a]">STAFF WORKSPACE</p></div>
   <nav className="flex-1 space-y-1 overflow-y-auto p-3">{allowed.map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>setSection(item.id)} className={`flex w-full items-center gap-3 rounded px-3 py-3 text-left text-xs ${section===item.id?"bg-[#c8a66a]/15 text-[#e3c68f]":"text-white/60 hover:bg-white/5"}`}><Icon size={16}/>{item.label}</button>})}</nav>
   <div className="border-t border-white/10 p-4"><p className="text-xs font-semibold">{name}</p><p className="mt-1 text-[9px] text-white/40">Staff Admin</p><button onClick={()=>void signOut()} className="mt-4 flex items-center gap-2 text-[10px] text-white/50"><LogOut size={13}/> Sign out</button></div>
  </aside>
  <div className="md:pl-[250px]"><header className="flex items-center justify-between border-b border-white/10 px-5 py-5 sm:px-8"><div><p className="text-[9px] tracking-[.2em] text-[#c8a66a]">UP’S FINE DINNING / STAFF</p><h1 className="mt-2 font-serif text-2xl">{current?.label||"Staff workspace"}</h1></div><button onClick={()=>void signOut()} className="flex items-center gap-2 border border-white/15 px-3 py-2 text-[10px] text-white/60"><LogOut size={13}/> Sign out</button></header>
   <div className="mx-auto max-w-6xl p-5 sm:p-8">{error&&<p className="mb-4 text-xs text-red-300">{error}</p>}
    <div className="mb-5 flex flex-wrap gap-2 md:hidden">{allowed.map(item=><button key={item.id} onClick={()=>setSection(item.id)} className={`border px-3 py-2 text-[10px] ${section===item.id?"border-[#c8a66a] text-[#e3c68f]":"border-white/15 text-white/60"}`}>{item.label}</button>)}</div>
    {!section?<div className="border border-white/10 bg-[#151310] p-6"><ShieldCheck className="text-[#c8a66a]"/><p className="mt-3 text-sm">No sections have been assigned to this account.</p><p className="mt-2 text-xs text-white/45">Contact the Super Admin to request access.</p></div>
    :section==="menu"?<AdminMenuManager/>:section==="orders"?<KitchenOrdersManager/>:section==="loyalty"?<LoyaltyRewardsManager/>:section==="customers"?<CustomersManager/>:<div className="border border-white/10 bg-[#151310] p-6"><p className="text-sm font-semibold">{current?.label}</p><p className="mt-2 text-xs leading-6 text-white/45">You have been granted access to this section. Its management workspace is not connected yet.</p></div>}
   </div>
  </div>
 </main>;
}
