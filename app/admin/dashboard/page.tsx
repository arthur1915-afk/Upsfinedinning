"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminMenuManager from "@/components/admin-menu-manager";
import KitchenOrdersManager from "@/components/kitchen-orders-manager";
import StaffAccessManager from "@/components/staff-access-manager";
import SalesReportsManager from "@/components/sales-reports-manager";
import RestaurantSettingsManager from "@/components/restaurant-settings-manager";
import LoyaltyRewardsManager from "@/components/loyalty-rewards-manager";
import CustomersManager from "@/components/customers-manager";
import { supabase } from "@/lib/supabase";
import {
  LayoutDashboard, ClipboardList, UtensilsCrossed, CalendarDays, Users,
  Images, BarChart3, Gift, Settings, Search, Bell, RefreshCw, Plus,
  ArrowUpRight, Clock3, CheckCircle2, ChefHat, ChevronDown, Menu, X,
  MapPin, Wine, PanelsTopLeft, LogOut
} from "lucide-react";

type Section = "overview" | "orders" | "menu" | "reservations" | "events" | "customers" | "gallery" | "loyalty" | "reports" | "settings" | "staff_access";

const foodCategories = ["Breakfast", "Platters", "Seafood Boil", "Pizza", "Rice Dishes", "Sauce", "Pasta", "Pepper Soup", "Soup", "Grilled", "Pepper Meat", "Shawarma", "Extras", "Main Course"];
const drinkCategories = ["Tea", "Whiskey", "Vodka", "Tequila", "Champagne", "Cognac", "Alcoholic Wine", "Non-Alcoholic Wine", "Energy Drinks", "Cocktails", "Mocktails", "Liqueurs", "Soft Drinks", "Beer", "Smoothies"];
const money = (amount: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(amount);

const navigation: { id: Section; label: string; icon: typeof LayoutDashboard; group: string }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, group: "MAIN" },
  { id: "orders", label: "Orders", icon: ClipboardList, group: "MAIN" },
  { id: "menu", label: "Menu management", icon: UtensilsCrossed, group: "MANAGEMENT" },
  { id: "reservations", label: "Reservations", icon: CalendarDays, group: "MANAGEMENT" },
  { id: "events", label: "Events & experiences", icon: PanelsTopLeft, group: "MANAGEMENT" },
  { id: "customers", label: "Customers", icon: Users, group: "MANAGEMENT" },
  { id: "gallery", label: "Gallery", icon: Images, group: "MANAGEMENT" },
  { id: "loyalty", label: "Loyalty & rewards", icon: Gift, group: "MANAGEMENT" },
  { id: "reports", label: "Sales reports", icon: BarChart3, group: "INSIGHTS" },
  { id: "settings", label: "Settings", icon: Settings, group: "INSIGHTS" },
  { id: "staff_access", label: "Staff & access control", icon: Users, group: "INSIGHTS" },
];

const descriptions: Record<Section, { eyebrow: string; title: string; subtitle: string }> = {
  overview: { eyebrow: "RESTAURANT PERFORMANCE", title: "Good evening, Dejurist.", subtitle: "Here’s what’s happening at UP’S today." },
  orders: { eyebrow: "ORDER OPERATIONS", title: "Orders.", subtitle: "Monitor incoming orders and follow each order through preparation and collection." },
  menu: { eyebrow: "FOOD & DRINKS", title: "Menu management.", subtitle: "Manage the exact food and drinks catalogue displayed on the UP’S website, including categories, prices, photographs and availability." },
  reservations: { eyebrow: "GUEST EXPERIENCE", title: "Reservations.", subtitle: "Manage table bookings, guest details and reservation status." },
  events: { eyebrow: "PRIVATE DINING & EXPERIENCES", title: "Events & experiences.", subtitle: "Publish events, private dining experiences and special occasions." },
  customers: { eyebrow: "GUEST DIRECTORY", title: "Customers.", subtitle: "View guest profiles, contact details and visit history." },
  gallery: { eyebrow: "VISUAL CONTENT", title: "Gallery.", subtitle: "Manage restaurant photographs and the images displayed on the website." },
  loyalty: { eyebrow: "CUSTOMER RELATIONSHIPS", title: "Loyalty & rewards.", subtitle: "Manage member accounts, points, rewards and redemptions." },
  reports: { eyebrow: "BUSINESS INTELLIGENCE", title: "Sales reports.", subtitle: "Review sales performance, order trends and popular menu items." },
  settings: { eyebrow: "CONTROL CENTRE", title: "Settings.", subtitle: "Restaurant details and operating preferences." },
  staff_access: { eyebrow: "SECURITY & PERMISSIONS", title: "Staff & access control.", subtitle: "Create staff accounts and control exactly which administration areas they can access." },
};

const metrics = [
  { label: "TODAY’S REVENUE", value: "₦0", note: "Sales recorded today", icon: BarChart3 },
  { label: "ORDERS TODAY", value: "0", note: "No orders recorded yet", icon: ClipboardList },
  { label: "TABLE RESERVATIONS", value: "0", note: "Bookings for today", icon: CalendarDays },
  { label: "ACTIVE MEMBERS", value: "0", note: "Loyalty programme", icon: Users },
];

function isSection(value: string | null): value is Section {
  return Boolean(value && navigation.some(item => item.id === value));
}

export default function AdminDashboardPage() {
  const [section, setSection] = useState<Section>("overview");
  const [authChecking, setAuthChecking] = useState(true);
  const [adminName, setAdminName] = useState("Super Admin");
  const [signingOut, setSigningOut] = useState(false);
  const [overviewOrders, setOverviewOrders] = useState<any[]>([]);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");
  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await supabase?.auth.signOut();
    } finally {
      window.location.replace("/admin");
    }
  }
  useEffect(() => {
    const syncSectionFromUrl = () => {
      const value = new URLSearchParams(window.location.search).get("section");
      setSection(isSection(value) ? value : "overview");
    };
    syncSectionFromUrl();
    window.addEventListener("popstate", syncSectionFromUrl);
    let active = true;
    async function verifySuperAdmin() {
      if (!supabase) {
        window.location.replace("/admin");
        return;
      }
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        window.location.replace("/admin");
        return;
      }
      const { data: admin, error } = await supabase
        .from("admin_users")
        .select("username,role,is_active")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (!active) return;
      if (error || !admin || admin.role !== "super_admin" || !admin.is_active) {
        await supabase.auth.signOut();
        window.location.replace("/admin");
        return;
      }
      setAdminName(admin.username || "Dejurist");
      setAuthChecking(false);
    }
    void verifySuperAdmin();
    return () => {
      active = false;
      window.removeEventListener("popstate", syncSectionFromUrl);
    };
  }, []);
  useEffect(() => {
    let active = true;
    async function loadOverview() {
      if (!supabase) { if (active) { setOverviewError("Supabase is not configured."); setOverviewLoading(false); } return; }
      const result = await supabase.from("kitchen_orders").select("id,items,subtotal,status,created_at").order("created_at", { ascending: false }).limit(100);
      if (!active) return;
      if (result.error) setOverviewError(result.error.message);
      else setOverviewOrders(result.data || []);
      setOverviewLoading(false);
    }
    void loadOverview();
    const timer = window.setInterval(() => void loadOverview(), 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const todayOrders = overviewOrders.filter(order => new Date(order.created_at).toDateString() === new Date().toDateString());
  const todayRevenue = todayOrders.filter(order => order.status !== "cancelled").reduce((sum, order) => sum + Number(order.subtotal || 0), 0);
  const overviewMetrics = [
    { label: "TODAY’S REVENUE", value: money(todayRevenue), note: "From non-cancelled kitchen orders", icon: BarChart3 },
    { label: "ORDERS TODAY", value: String(todayOrders.length), note: "Orders received today", icon: ClipboardList },
    { label: "TABLE RESERVATIONS", value: "—", note: "Reservation summary not connected", icon: CalendarDays },
    { label: "ACTIVE MEMBERS", value: "—", note: "Loyalty summary not connected", icon: Users },
  ];
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [menuType, setMenuType] = useState<"Food" | "Drinks">("Food");
  const [menuCategory, setMenuCategory] = useState("All");
  const current = descriptions[section];
  const activeCategories = menuType === "Food" ? foodCategories : drinkCategories;

  const groups = ["MAIN", "MANAGEMENT", "INSIGHTS"];

  function choose(id: Section) {
    setSection(id);
    setSidebarOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set("section", id);
    window.history.pushState({}, "", url);
  }

  if (authChecking) return <main className="flex min-h-screen items-center justify-center bg-[#0c0b0a] text-xs tracking-widest text-[#c8a66a]">VERIFYING ADMIN ACCESS…</main>;

  return <main className="min-h-screen bg-[#0c0b0a] text-[#f4f0e8]">
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-white/[.08] bg-[#11100e] transition-transform lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="flex h-[76px] items-center gap-3 border-b border-white/[.08] px-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#c8a66a] font-serif text-lg text-[#d7b779]">U</div>
        <div><p className="font-serif text-[17px] tracking-[.12em]">UP’S</p><p className="mt-0.5 text-[8px] font-semibold tracking-[.28em] text-[#c8a66a]">ADMINISTRATION</p></div>
        <button className="ml-auto text-white/45 lg:hidden" onClick={()=>setSidebarOpen(false)} aria-label="Close menu"><X size={18}/></button>
      </div>
      <div className="border-b border-white/[.08] px-5 py-5">
        <p className="text-[9px] font-bold tracking-[.2em] text-white/35">WORKSPACE</p>
        <div className="mt-3 flex items-center gap-3 rounded border border-white/[.08] bg-white/[.025] p-3">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-[#c8a66a]/15 text-[#d8bd8c]"><ChefHat size={16}/></div>
          <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">UP’S Fine Dinning</p><p className="mt-1 text-[9px] text-white/40">Kaduna · Nigeria</p></div>
          <ChevronDown size={14} className="text-white/35"/>
        </div>
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {groups.map(group=><div key={group}><p className="px-3 pb-2 text-[9px] font-bold tracking-[.2em] text-white/30">{group}</p><div className="space-y-1">{navigation.filter(item=>item.group===group).map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>choose(item.id)} className={`flex w-full items-center gap-3 rounded px-3 py-2.5 text-left text-xs transition ${section===item.id?"bg-[#c8a66a]/[.13] text-[#e3c68f]":"text-white/55 hover:bg-white/[.04] hover:text-white"}`}><Icon size={16}/><span>{item.label}</span>{item.id==="orders"&&<span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#c8a66a]"/>}</button>})}</div></div>)}
      </nav>
      <div className="border-t border-white/[.08] p-4"><Link href="/" className="flex items-center gap-3 px-3 py-2 text-xs text-white/45 hover:text-white"><ArrowUpRight size={15}/> View live website</Link><div className="mt-3 flex items-center gap-3 border-t border-white/[.07] px-2 pt-4"><div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#c8a66a]/15 text-[10px] font-bold text-[#d8bd8c]">D</div><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{adminName}</p><p className="mt-0.5 text-[9px] text-white/35">Super Admin · Full access</p></div><span className="h-1.5 w-1.5 rounded-full bg-amber-400"/></div></div>
    </aside>
    {sidebarOpen&&<button className="fixed inset-0 z-30 bg-black/70 lg:hidden" onClick={()=>setSidebarOpen(false)} aria-label="Close sidebar"/>}
    <div className="min-h-screen lg:pl-[260px]">
      <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-white/[.08] bg-[#0c0b0a]/95 px-5 backdrop-blur sm:px-8">
        <div className="flex items-center gap-3"><button className="text-white/60 lg:hidden" onClick={()=>setSidebarOpen(true)} aria-label="Open menu"><Menu size={20}/></button><div><p className="text-[9px] font-semibold tracking-[.18em] text-white/35">UP’S FINE DINNING / ADMIN</p><p className="mt-1 text-xs text-white/65">{current.eyebrow}</p></div></div>
        <div className="flex items-center gap-3"><span className="hidden items-center gap-2 text-[10px] text-white/35 sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-amber-400"/> PUBLIC MENU PREVIEW</span><button className="flex h-9 w-9 items-center justify-center rounded border border-white/10 text-white/45" aria-label="Notifications"><Bell size={16}/></button><button onClick={() => void signOut()} disabled={signingOut} className="flex items-center gap-2 border border-[#c8a66a]/35 px-3 py-2 text-[9px] font-bold tracking-widest text-[#d8bd8c] transition hover:bg-[#c8a66a]/10 disabled:opacity-50"><LogOut size={13}/>{signingOut ? "SIGNING OUT…" : "LOG OUT"}</button></div>
      </header>
      <div className="mx-auto max-w-[1500px] px-5 py-8 sm:px-8 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="text-[9px] font-bold tracking-[.22em] text-[#c8a66a]">{current.eyebrow}</p><h1 className="mt-3 font-serif text-3xl tracking-tight sm:text-[38px]">{current.title}</h1><p className="mt-2 max-w-2xl text-xs leading-6 text-white/45">{current.subtitle}</p></div><div className="flex items-center gap-2"><button onClick={()=>setSearch("")} className="flex items-center gap-2 border border-white/10 px-3 py-2.5 text-[10px] text-white/50"><RefreshCw size={13}/> Refresh</button><span className="border border-white/10 px-3 py-2.5 text-[9px] tracking-widest text-white/40">KADUNA · NGN</span></div></div>
        {section==="staff_access"?<StaffAccessManager />:section==="menu"?<AdminMenuManager />:section==="orders"?<KitchenOrdersManager />:section==="reports"?<SalesReportsManager />:section==="settings"?<RestaurantSettingsManager />:section==="loyalty"?<LoyaltyRewardsManager />:section==="customers"?<CustomersManager />:section==="overview"?<>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{overviewMetrics.map(metric=>{const Icon=metric.icon;return <article key={metric.label} className="border border-white/[.09] bg-[#151310] p-5"><div className="flex items-center justify-between"><span className="text-[9px] font-bold tracking-[.16em] text-white/40">{metric.label}</span><Icon size={16} className="text-[#c8a66a]"/></div><p className="mt-5 font-serif text-3xl">{metric.value}</p><p className="mt-2 text-[10px] text-white/35">{metric.note}</p></article>})}</div>
          <div className="mt-5 grid gap-5 xl:grid-cols-[1.45fr_1fr]"><section className="border border-white/[.09] bg-[#151310]"><div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4"><div><p className="text-xs font-semibold">Recent orders</p><p className="mt-1 text-[10px] text-white/35">Latest customer activity</p></div><button onClick={()=>choose("orders")} className="text-[9px] font-bold tracking-widest text-[#d6b77d]">VIEW ALL</button></div><div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center"><ClipboardList size={25} className="text-white/20"/><p className="mt-3 text-xs text-white/50">Your recent orders will appear here.</p><p className="mt-1 text-[10px] text-white/30">Connect the ordering service to populate this panel.</p></div></section><section className="border border-white/[.09] bg-[#151310]"><div className="border-b border-white/[.07] px-5 py-4"><p className="text-xs font-semibold">Quick access</p><p className="mt-1 text-[10px] text-white/35">Frequently used areas</p></div><div className="grid grid-cols-2 gap-2 p-4">{[{id:"menu" as Section,label:"Edit menu",icon:UtensilsCrossed},{id:"reservations" as Section,label:"Bookings",icon:CalendarDays},{id:"events" as Section,label:"Add event",icon:CalendarDays},{id:"reports" as Section,label:"View reports",icon:BarChart3}].map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>choose(item.id)} className="flex min-h-[90px] flex-col items-start justify-between border border-white/[.08] p-3 text-left hover:border-[#c8a66a]/50"><Icon size={17} className="text-[#c8a66a]"/><span className="text-[10px] text-white/65">{item.label}</span></button>})}</div></section></div>
          <section className="mt-5 border border-white/[.09] bg-[#151310] p-5"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold">Restaurant operations</p><p className="mt-1 text-[10px] text-white/35">Management areas and setup status</p></div><span className="text-[9px] tracking-widest text-white/35">WORKSPACE</span></div><div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{[{name:"Menu catalogue",detail:"Food, drinks & pricing",id:"menu" as Section},{name:"Reservations",detail:"Tables & guest requests",id:"reservations" as Section},{name:"Events",detail:"Private dining & experiences",id:"events" as Section},{name:"Guest relationships",detail:"Customers & loyalty",id:"customers" as Section}].map(item=><button key={item.id} onClick={()=>choose(item.id)} className="border border-white/[.07] p-4 text-left hover:border-[#c8a66a]/40"><p className="text-xs font-semibold">{item.name}</p><p className="mt-1 text-[10px] text-white/35">{item.detail}</p></button>)}</div></section>
        </>:<section className="mt-8 border border-white/[.09] bg-[#151310] p-5"><p className="text-xs text-white/50">This workspace is not connected yet.</p></section>}
        <p className="mt-8 text-center text-[9px] tracking-[.12em] text-white/25">UP’S FINE DINNING · ADMINISTRATION · KADUNA, NIGERIA</p>
      </div>
    </div>
  </main>;
}
