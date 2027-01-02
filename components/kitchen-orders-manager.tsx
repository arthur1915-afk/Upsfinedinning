"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { RefreshCw, ChefHat, Clock3, AlertCircle } from "lucide-react";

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

export default function KitchenOrdersManager() {
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState("");

  const updateStatus = async (orderId: string, status: string) => {
    if (!supabase) return;
    setUpdatingId(orderId);
    setUpdateError("");
    const { error: updateFailure } = await supabase
      .from("kitchen_orders")
      .update({ status })
      .eq("id", orderId);
    if (updateFailure) {
      setUpdateError("Could not update order " + orderId.slice(0, 8).toUpperCase() + ": " + updateFailure.message);
    } else {
      setOrders(current => current.map(order => order.id === orderId ? { ...order, status } : order));
    }
    setUpdatingId(null);
  };

  const load = useCallback(async () => {
    if (!supabase) {
      setError("Supabase is not configured. Check the Vercel environment variables.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("kitchen_orders")
      .select("id,items,subtotal,status,created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (queryError) {
      setError(queryError.message + (queryError.code ? " [" + queryError.code + "]" : ""));
      setOrders([]);
    } else {
      setOrders((data || []) as KitchenOrder[]);
      setLastUpdated(new Date());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  return <section className="mt-8 border border-white/[.09] bg-[#151310]">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.07] px-5 py-4">
      <div>
        <p className="text-xs font-semibold">Live kitchen orders</p>
        <p className="mt-1 text-[10px] text-white/40">Automatically refreshes every 15 seconds · Latest 100 orders</p>
      </div>
      <button onClick={() => void load()} disabled={loading} className="flex items-center gap-2 border border-white/15 px-3 py-2 text-[9px] font-bold tracking-widest text-[#e0c18a] disabled:opacity-50">
        <RefreshCw size={13} className={loading ? "animate-spin" : ""}/> REFRESH
      </button>
    </div>
    {updateError && <p role="alert" className="mx-5 mt-4 border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-200">{updateError}</p>}\n    {error ? <div className="m-5 flex gap-3 border border-red-500/30 bg-red-950/20 p-4 text-xs text-red-200">
      <AlertCircle size={17} className="shrink-0"/>
      <div><p className="font-semibold">Could not load kitchen orders</p><p className="mt-2 break-words text-red-200/80">{error}</p><p className="mt-2 text-red-200/70">Confirm that the kitchen_orders migration has been run and that the public kitchen-order read policy is installed.</p></div>
    </div> : loading && orders.length === 0 ? <div className="flex min-h-52 items-center justify-center text-xs text-white/45">Loading kitchen orders…</div> : orders.length === 0 ? <div className="flex min-h-60 flex-col items-center justify-center px-6 text-center">
      <ChefHat size={28} className="text-[#c8a66a]"/>
      <p className="mt-4 font-serif text-2xl">No kitchen orders yet</p>
      <p className="mt-2 max-w-sm text-xs leading-6 text-white/40">New customer orders will appear here automatically once they are saved to the kitchen orders table.</p>
    </div> : <div className="divide-y divide-white/[.07]">
      {orders.map(order => <article key={order.id} className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-[9px] font-bold tracking-[.16em] text-[#c8a66a]">ORDER {order.id.slice(0, 8).toUpperCase()}</p><p className="mt-2 flex items-center gap-2 text-[10px] text-white/40"><Clock3 size={12}/>{new Date(order.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</p></div>
          <label className="flex items-center gap-2 text-[9px] font-bold tracking-wider text-white/40">STATUS<select aria-label={"Update status for order " + order.id.slice(0, 8)} value={order.status} disabled={updatingId === order.id} onChange={event => void updateStatus(order.id, event.target.value)} className="border border-[#c8a66a]/30 bg-[#201c16] px-2 py-2 text-[10px] font-bold uppercase text-[#e0c18a] outline-none disabled:opacity-50"><option value="pending">Pending</option><option value="preparing">Preparing</option><option value="ready">Ready</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select>{updatingId === order.id && <span className="text-white/40">Saving…</span>}</label>
        </div>
        <div className="mt-4 space-y-2">
          {(Array.isArray(order.items) ? order.items : []).map((item, index) => <div key={index} className="flex justify-between gap-3 text-xs"><span className="text-white/75">{item.quantity || 1} × {item.name || "Menu item"}</span><span className="text-white/35">{item.category || ""}</span></div>)}
        </div>
        <div className="mt-4 flex justify-between border-t border-white/[.07] pt-3 text-xs"><span className="text-white/45">Order subtotal</span><strong className="text-[#e0c18a]">{money(order.subtotal)}</strong></div>
      </article>)}
    </div>}
    {lastUpdated && <p className="px-5 pb-4 text-[9px] text-white/30">Last checked {lastUpdated.toLocaleTimeString("en-NG")}</p>}
  </section>;
}
