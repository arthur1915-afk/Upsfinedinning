"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { RefreshCw, ChefHat, Clock3, AlertCircle, Search, LayoutGrid, List, PackageCheck } from "lucide-react";

type KitchenOrder = {
  id: string;
  items: Array<{ name?: string; quantity?: number; category?: string }>;
  subtotal: number;
  status: string;
  created_at: string;
};

const money = (value: number) => new Intl.NumberFormat("en-NG", {
  style: "currency", currency: "NGN", maximumFractionDigits: 0,
}).format(Number(value || 0));

const statuses = ["all", "pending", "preparing", "ready", "completed", "cancelled"];
const statusStyle: Record<string, string> = {
  pending: "border-amber-400/25 bg-amber-400/10 text-amber-300",
  preparing: "border-sky-400/25 bg-sky-400/10 text-sky-300",
  ready: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
  completed: "border-white/10 bg-white/5 text-white/45",
  cancelled: "border-red-400/25 bg-red-400/10 text-red-300",
};

export default function KitchenOrdersManager() {
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [compact, setCompact] = useState(true);

  const updateStatus = async (orderId: string, status: string) => {
    if (!supabase) return;
    setUpdatingId(orderId);
    setUpdateError("");
    const { error: updateFailure } = await supabase.from("kitchen_orders").update({ status }).eq("id", orderId);
    if (updateFailure) setUpdateError("Could not update order " + orderId.slice(0, 8).toUpperCase() + ": " + updateFailure.message);
    else setOrders(current => current.map(order => order.id === orderId ? { ...order, status } : order));
    setUpdatingId(null);
  };

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase is not configured. Check the Vercel environment variables."); setLoading(false); return; }
    setLoading(true); setError("");
    const { data, error: queryError } = await supabase.from("kitchen_orders").select("id,items,subtotal,status,created_at").order("created_at", { ascending: false }).limit(100);
    if (queryError) { setError(queryError.message + (queryError.code ? " [" + queryError.code + "]" : "")); setOrders([]); }
    else { setOrders((data || []) as KitchenOrder[]); setLastUpdated(new Date()); }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  const counts = useMemo(() => Object.fromEntries(statuses.map(s => [s, s === "all" ? orders.length : orders.filter(o => o.status === s).length])), [orders]);
  const visibleOrders = useMemo(() => orders.filter(order => {
    const matchesStatus = filter === "all" || order.status === filter;
    const id = order.id.slice(0, 8).toLowerCase();
    const itemText = (Array.isArray(order.items) ? order.items : []).map(item => item.name || "").join(" ").toLowerCase();
    return matchesStatus && (!query.trim() || id.includes(query.toLowerCase()) || itemText.includes(query.toLowerCase()));
  }), [orders, filter, query]);

  return <section className="mt-8 space-y-4">
    <div className="border border-white/[.09] bg-[#151310]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.07] px-5 py-4">
        <div><p className="text-sm font-semibold">Live kitchen orders</p><p className="mt-1 text-[10px] text-white/40">Auto-refreshes every 15 seconds · Showing latest 100 orders</p></div>
        <div className="flex items-center gap-2">
          <button onClick={() => setCompact(v => !v)} title={compact ? "Switch to list view" : "Switch to grid view"} className="flex items-center gap-2 border border-white/10 px-3 py-2 text-[10px] text-white/60">{compact ? <LayoutGrid size={14}/> : <List size={14}/>} {compact ? "GRID" : "LIST"}</button>
          <button onClick={() => void load()} disabled={loading} className="flex items-center gap-2 border border-[#c8a66a]/30 px-3 py-2 text-[10px] font-bold tracking-widest text-[#e0c18a] disabled:opacity-50"><RefreshCw size={13} className={loading ? "animate-spin" : ""}/> REFRESH</button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-px bg-white/[.06] sm:grid-cols-3 lg:grid-cols-5">
        <div className="bg-[#151310] px-4 py-3"><p className="text-[9px] uppercase tracking-widest text-white/35">All orders</p><p className="mt-1 text-xl font-semibold">{counts.all}</p></div>
        {(["pending", "preparing", "ready", "completed"] as const).map(s => <div key={s} className="bg-[#151310] px-4 py-3"><p className="text-[9px] uppercase tracking-widest text-white/35">{s}</p><p className="mt-1 text-xl font-semibold">{counts[s]}</p></div>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap gap-1.5">{statuses.map(s => <button key={s} onClick={() => setFilter(s)} className={`border px-3 py-2 text-[9px] font-bold uppercase tracking-wider transition ${filter === s ? "border-[#c8a66a] bg-[#c8a66a]/10 text-[#e4c58e]" : "border-white/10 text-white/45 hover:border-white/25"}`}>{s} <span className="ml-1 opacity-60">{counts[s]}</span></button>)}</div>
        <label className="flex items-center gap-2 border border-white/10 px-3 py-2 text-white/40"><Search size={13}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search order or item…" className="w-40 bg-transparent text-[10px] text-white outline-none placeholder:text-white/30"/></label>
      </div>
    </div>

    {updateError && <p role="alert" className="border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-200">{updateError}</p>}
    {error ? <div className="flex gap-3 border border-red-500/30 bg-red-950/20 p-4 text-xs text-red-200"><AlertCircle size={17} className="shrink-0"/><div><p className="font-semibold">Could not load kitchen orders</p><p className="mt-2 break-words text-red-200/80">{error}</p><p className="mt-2 text-red-200/70">Confirm that the kitchen_orders migration and public read policy are installed.</p></div></div>
    : loading && orders.length === 0 ? <div className="flex min-h-52 items-center justify-center text-xs text-white/45">Loading kitchen orders…</div>
    : visibleOrders.length === 0 ? <div className="flex min-h-52 flex-col items-center justify-center border border-white/[.09] bg-[#151310] px-6 text-center"><ChefHat size={28} className="text-[#c8a66a]"/><p className="mt-4 font-serif text-2xl">{orders.length ? "No matching orders" : "No kitchen orders yet"}</p><p className="mt-2 max-w-sm text-xs leading-6 text-white/40">{orders.length ? "Try another status filter or search term." : "New customer orders will appear here automatically once they are saved."}</p></div>
    : <div className={compact ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" : "space-y-3"}>
      {visibleOrders.map(order => <article key={order.id} className="flex min-w-0 flex-col border border-white/[.09] bg-[#151310] p-4 transition hover:border-[#c8a66a]/35">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0"><p className="text-[9px] font-bold tracking-[.16em] text-[#c8a66a]">ORDER #{order.id.slice(0, 8).toUpperCase()}</p><p className="mt-1 flex items-center gap-1.5 text-[9px] text-white/40"><Clock3 size={11}/>{new Date(order.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</p></div>
          <span className={`shrink-0 border px-2 py-1 text-[8px] font-bold uppercase tracking-wider ${statusStyle[order.status] || statusStyle.pending}`}>{order.status}</span>
        </div>
        <div className="my-3 border-t border-white/[.07]"/>
        <div className="min-h-0 flex-1 space-y-2">
          {(Array.isArray(order.items) ? order.items : []).map((item, index) => <div key={index} className="flex justify-between gap-2 text-[11px]"><span className="min-w-0 text-white/80">{item.quantity || 1} × {item.name || "Menu item"}</span>{item.category && <span className="shrink-0 text-[9px] text-white/30">{item.category}</span>}</div>)}
          {(!Array.isArray(order.items) || order.items.length === 0) && <p className="text-[10px] text-white/35">No item details available</p>}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-white/[.07] pt-3"><div><p className="text-[8px] uppercase tracking-widest text-white/35">Subtotal</p><strong className="mt-1 block text-sm text-[#e0c18a]">{money(order.subtotal)}</strong></div><PackageCheck size={18} className="text-white/20"/></div>
        <label className="mt-3 block text-[8px] font-bold uppercase tracking-widest text-white/35">Update status
          <select aria-label={"Update status for order " + order.id.slice(0, 8)} value={order.status} disabled={updatingId === order.id} onChange={event => void updateStatus(order.id, event.target.value)} className="mt-1.5 w-full border border-white/10 bg-[#201c16] px-2.5 py-2.5 text-[10px] font-bold uppercase text-[#e0c18a] outline-none disabled:opacity-50"><option value="pending">Pending</option><option value="preparing">Preparing</option><option value="ready">Ready</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select>
        </label>
        {updatingId === order.id && <p className="mt-2 text-[9px] text-white/40">Saving status…</p>}
      </article>)}
    </div>}
    {lastUpdated && <p className="px-1 text-[9px] text-white/30">Last checked {lastUpdated.toLocaleTimeString("en-NG")} · {visibleOrders.length} orders displayed</p>}
  </section>;
}
