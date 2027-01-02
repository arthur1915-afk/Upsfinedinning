"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { RefreshCw, TrendingUp, ShoppingBag, Wallet, CalendarDays, Download, AlertCircle } from "lucide-react";

type ReportOrder = { id: string; items: Array<{name?:string;quantity?:number}>; subtotal: number; status: string; created_at: string; payment_status: string; amount_paid: number; refunded_amount: number; payment_method: string|null };
type Period = "7" | "30" | "90" | "all";
const money = (value:number) => new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(value);
const dayKey = (date:Date) => date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");

export default function SalesReportsManager() {
  const [orders,setOrders] = useState<ReportOrder[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [period,setPeriod] = useState<Period>("7");
  const [lastUpdated,setLastUpdated] = useState<Date|null>(null);
  const [savingPayment,setSavingPayment] = useState<string|null>(null);
  const [paymentMessage,setPaymentMessage] = useState("");
  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase is not configured."); setLoading(false); return; }
    setLoading(true); setError("");
    const {data,error:queryError} = await supabase.from("kitchen_orders").select("id,items,subtotal,status,created_at,payment_status,amount_paid,refunded_amount,payment_method").order("created_at",{ascending:false}).limit(5000);
    if(queryError) { const message=queryError.message||"Unknown database error"; const missingPaymentSchema=/payment_status|amount_paid|refunded_amount|payment_method|schema cache|column .* does not exist/i.test(message); setError(missingPaymentSchema ? "Payment tracking database setup is incomplete. In Supabase, open SQL Editor and run the migration supabase/migrations/202701030001_order_payment_tracking.sql, then refresh this page. Details: "+message : message); setOrders([]);} else {setOrders((data||[]) as ReportOrder[]);setLastUpdated(new Date());}
    setLoading(false);
  },[]);
  useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),30000);return()=>window.clearInterval(timer);},[load]);
  const updatePayment = async (order: ReportOrder, changes: Record<string,unknown>) => {
    if (!supabase) return;
    setSavingPayment(order.id); setPaymentMessage("");
    const payload = { payment_status: order.payment_status || "unpaid", amount_paid: Number(order.amount_paid || 0), refunded_amount: Number(order.refunded_amount || 0), payment_method: order.payment_method || null, ...changes };
    const { error: updateError } = await supabase.from("kitchen_orders").update(payload).eq("id", order.id);
    if (updateError) setPaymentMessage("Payment update failed: " + updateError.message);
    else { setOrders(current => current.map(item => item.id === order.id ? { ...item, ...payload } as ReportOrder : item)); setPaymentMessage("Payment record saved."); }
    setSavingPayment(null);
  };
  const filtered = useMemo(()=>{
    if(period==="all") return orders;
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate()-Number(period)+1); cutoff.setHours(0,0,0,0);
    return orders.filter(o=>new Date(o.created_at)>=cutoff);
  },[orders,period]);
  const valid = filtered.filter(o=>o.status!=="cancelled");
  const revenue = valid.reduce((sum,o)=>sum+Number(o.subtotal||0),0);
  const average = valid.length ? revenue/valid.length : 0;
  const cashCollected = valid.reduce((sum,o)=>sum+Math.max(0,Number(o.amount_paid||0)-Number(o.refunded_amount||0)),0);
  const outstanding = valid.reduce((sum,o)=>sum+Math.max(0,Number(o.subtotal||0)-Number(o.amount_paid||0)),0);
  const refunds = valid.reduce((sum,o)=>sum+Number(o.refunded_amount||0),0);
  const daily = useMemo(()=>{
    const days = period==="7" ? 7 : period==="30" ? 30 : period==="90" ? 90 : 30;
    const start = new Date(); start.setHours(0,0,0,0); start.setDate(start.getDate()-days+1);
    return Array.from({length:days},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);const key=dayKey(d);const total=valid.filter(o=>dayKey(new Date(o.created_at))===key).reduce((s,o)=>s+Number(o.subtotal||0),0);return {key,label:d.toLocaleDateString("en-NG",{day:"numeric",month:days===7?"short":undefined}),total};});
  },[valid,period]);
  const max = Math.max(1,...daily.map(d=>d.total));
  const topItems = useMemo(()=>{
    const map = new Map<string,number>();
    valid.forEach(o=>(Array.isArray(o.items)?o.items:[]).forEach(item=>{const name=item.name||"Menu item";map.set(name,(map.get(name)||0)+Number(item.quantity||1));}));
    return Array.from(map.entries()).sort((a,b)=>b[1]-a[1]).slice(0,6);
  },[valid]);
  const exportCsv = () => {
    const rows=[["Order ID","Date","Order status","Order value NGN","Payment status","Amount paid NGN","Refunded NGN","Payment method","Outstanding NGN"],...filtered.map(o=>[o.id,new Date(o.created_at).toISOString(),o.status,String(o.subtotal||0),o.payment_status||"unpaid",String(o.amount_paid||0),String(o.refunded_amount||0),o.payment_method||"",String(Math.max(0,Number(o.subtotal||0)-Number(o.amount_paid||0)))])];
    const csv=rows.map(row=>row.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(",")).join("\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));const a=document.createElement("a");a.href=url;a.download="ups-sales-report.csv";a.click();URL.revokeObjectURL(url);
  };
  const cards=[{label:"ORDER VALUE",value:money(revenue),note:"Non-cancelled order subtotals",icon:Wallet},{label:"PAYMENTS RECEIVED",value:money(cashCollected),note:"Recorded payments less refunds",icon:ShoppingBag},{label:"OUTSTANDING BALANCE",value:money(outstanding),note:"Order value less amount received",icon:TrendingUp},{label:"REFUNDS ISSUED",value:money(refunds),note:"Manually recorded refunds",icon:CalendarDays}];
  return <section className="mt-8 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 border border-white/[.09] bg-[#151310] p-4 sm:p-5">
      <div><p className="text-xs font-semibold">Sales performance</p><p className="mt-1 text-[10px] text-white/40">Order value, order volume and menu performance · Nigerian naira</p></div>
      <div className="flex flex-wrap gap-2"><select aria-label="Report period" value={period} onChange={e=>setPeriod(e.target.value as Period)} className="border border-white/10 bg-[#201c16] px-3 py-2 text-[10px] text-[#e0c18a]"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All available</option></select><button onClick={()=>void load()} disabled={loading} className="flex items-center gap-2 border border-white/10 px-3 py-2 text-[10px] text-white/65 disabled:opacity-50"><RefreshCw size={13} className={loading?"animate-spin":""}/> Refresh</button><button onClick={exportCsv} disabled={!filtered.length} className="flex items-center gap-2 bg-[#c8a66a] px-3 py-2 text-[10px] font-bold text-[#17130e] disabled:opacity-40"><Download size={13}/> Export CSV</button></div>
    </div>
    {paymentMessage&&<p role="status" className="border border-[#c8a66a]/20 bg-[#c8a66a]/[.06] p-3 text-[10px] text-[#e0c18a]">{paymentMessage}</p>}{error&&<div className="flex gap-3 border border-red-500/30 bg-red-950/20 p-4 text-xs text-red-200"><AlertCircle size={16}/><div><b>Could not load sales data</b><p className="mt-1">{error}</p></div></div>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(card=>{const Icon=card.icon;return <article key={card.label} className="border border-white/[.09] bg-[#151310] p-5"><div className="flex items-center justify-between"><span className="text-[9px] font-bold tracking-[.16em] text-white/40">{card.label}</span><Icon size={16} className="text-[#c8a66a]"/></div><p className="mt-5 font-serif text-2xl sm:text-3xl">{loading?"—":card.value}</p><p className="mt-2 text-[10px] text-white/35">{card.note}</p></article>;})}</div>
    <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
      <section className="border border-white/[.09] bg-[#151310] p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">Revenue trend</p><p className="mt-1 text-[10px] text-white/40">Daily order revenue for the selected period</p></div><span className="text-[9px] text-white/30">NGN</span></div>
        {loading?<p className="py-20 text-center text-xs text-white/40">Loading sales trend…</p>:!valid.length?<p className="py-20 text-center text-xs text-white/40">No sales recorded in this period.</p>:<div className="mt-7 flex h-52 items-end gap-1.5 sm:gap-2">{daily.map((d,i)=><div key={d.key} title={d.label+": "+money(d.total)} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"><div className="flex h-40 w-full items-end"><div className="w-full rounded-t-sm bg-gradient-to-t from-[#8e6d37] to-[#d8b979] opacity-90 transition-all" style={{height:Math.max(d.total?4:1,d.total/max*100)+"%"}}/></div><span className="w-full truncate text-center text-[8px] text-white/35">{period==="7"?d.label:(i%Math.ceil(daily.length/7)===0?d.label:"")}</span></div>)}</div>}
      </section>
      <section className="border border-white/[.09] bg-[#151310] p-5"><p className="text-sm font-semibold">Best-selling items</p><p className="mt-1 text-[10px] text-white/40">Units ordered in this period</p>{topItems.length?<div className="mt-5 space-y-4">{topItems.map(([name,count],i)=><div key={name}><div className="mb-1.5 flex items-center justify-between gap-3 text-[10px]"><span className="truncate text-white/70">{i+1}. {name}</span><b className="text-[#e0c18a]">{count}</b></div><div className="h-1.5 overflow-hidden rounded-full bg-white/[.07]"><div className="h-full rounded-full bg-[#c8a66a]" style={{width:(count/topItems[0][1]*100)+"%"}}/></div></div>)}</div>:<p className="py-12 text-center text-xs text-white/40">No item sales data available.</p>}</section>
    </div>
    <section className="border border-white/[.09] bg-[#151310]"><div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[.07] px-5 py-4"><div><p className="text-xs font-semibold">Recent transactions</p><p className="mt-1 text-[10px] text-white/35">Record payments manually · this does not charge customers</p></div><span className="text-[9px] text-white/30">{filtered.length} orders</span></div><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left"><thead className="bg-white/[.025] text-[8px] tracking-widest text-white/35"><tr><th className="px-5 py-3">ORDER</th><th className="px-5 py-3">DATE</th><th className="px-5 py-3">ITEMS</th><th className="px-5 py-3">ORDER STATUS</th><th className="px-5 py-3">PAYMENT</th><th className="px-5 py-3">METHOD</th><th className="px-5 py-3 text-right">ORDER VALUE</th></tr></thead><tbody className="divide-y divide-white/[.06]">{filtered.slice(0,20).map(o=><tr key={o.id} className="text-[10px]"><td className="px-5 py-3 font-semibold text-[#d9bd8c]">#{o.id.slice(0,8).toUpperCase()}</td><td className="px-5 py-3 text-white/45">{new Date(o.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</td><td className="max-w-[220px] truncate px-5 py-3 text-white/60">{(o.items||[]).map(x=>(x.quantity||1)+"× "+(x.name||"Item")).join(", ")}</td><td className="px-5 py-3 uppercase text-white/45">{o.status}</td><td className="px-5 py-3"><select disabled={savingPayment===o.id} value={o.payment_status||"unpaid"} onChange={e=>{const status=e.target.value;const amount=status==="paid"?Number(o.subtotal||0):status==="unpaid"?0:Number(o.amount_paid||0);const refund=status==="refunded"?Number(o.amount_paid||o.subtotal||0):status==="unpaid"?0:Number(o.refunded_amount||0);void updatePayment(o,{payment_status:status,amount_paid:amount,refunded_amount:refund});}} className="border border-white/10 bg-[#201c16] px-2 py-1.5 text-[9px] uppercase text-[#e0c18a]"><option value="unpaid">Unpaid</option><option value="partial">Partial</option><option value="paid">Paid</option><option value="refunded">Refunded</option></select><div className="mt-2 space-y-1"><label className="flex items-center gap-1 text-[8px] text-white/35">Received ₦<input type="number" min="0" max={Number(o.subtotal||0)} defaultValue={Number(o.amount_paid||0)} onBlur={e=>{const amount=Math.max(0,Math.min(Number(o.subtotal||0),Number(e.target.value||0)));void updatePayment(o,{amount_paid:amount,payment_status:amount===0?"unpaid":amount>=Number(o.subtotal||0)?"paid":"partial"});}} className="w-20 border border-white/10 bg-black/20 px-1 py-1 text-[9px] text-white"/></label><label className="flex items-center gap-1 text-[8px] text-white/35">Refunded ₦<input type="number" min="0" max={Number(o.amount_paid||0)} defaultValue={Number(o.refunded_amount||0)} onBlur={e=>{const amount=Math.max(0,Math.min(Number(o.amount_paid||0),Number(e.target.value||0)));void updatePayment(o,{refunded_amount:amount,payment_status:amount>=Number(o.amount_paid||0)&&amount>0?"refunded":Number(o.amount_paid||0)>0?"partial":"unpaid"});}} className="w-20 border border-white/10 bg-black/20 px-1 py-1 text-[9px] text-white"/></label></div></td><td className="px-5 py-3"><select value={o.payment_method||""} onChange={e=>void updatePayment(o,{payment_method:e.target.value||null})} className="border border-white/10 bg-[#201c16] px-2 py-1.5 text-[9px] text-white/65"><option value="">Not set</option><option value="cash">Cash</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option><option value="online">Online</option><option value="other">Other</option></select></td><td className="px-5 py-3 text-right font-semibold text-white/75">{money(Number(o.subtotal||0))}</td></tr>)}</tbody></table></div>{!filtered.length&&!loading&&<p className="py-10 text-center text-xs text-white/40">No transactions for this period.</p>}</section>
    {lastUpdated&&<p className="text-right text-[9px] text-white/30">Auto-refreshes every 30 seconds · Last refreshed {lastUpdated.toLocaleTimeString("en-NG")}</p>}
  </section>;
}
