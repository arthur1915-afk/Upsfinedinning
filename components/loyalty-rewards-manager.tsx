"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Users, Gift, Star, Plus, RefreshCw, Search, Coins, ArrowUpRight, ArrowDownRight, Award, X, Save, History, TicketCheck } from "lucide-react";

type Member = { id:string; full_name:string; email:string|null; phone:string|null; points_balance:number; lifetime_points:number; member_status:"active"|"suspended"; joined_at:string };
type Reward = { id:string; name:string; description:string; points_cost:number; reward_type:"discount"|"free_item"|"experience"; reward_value:number; is_active:boolean; stock_limit:number|null; redeemed_count:number };
type Transaction = { id:string; member_id:string; reward_id:string|null; transaction_type:string; points_change:number; description:string; created_at:string };
type Tab = "members"|"rewards"|"activity";
const money=(n:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(n);
const errorText=(e:any)=>e?.message||"Something went wrong. Please try again.";

export default function LoyaltyRewardsManager(){
 const [tab,setTab]=useState<Tab>("members");
 const [members,setMembers]=useState<Member[]>([]);
 const [rewards,setRewards]=useState<Reward[]>([]);
 const [transactions,setTransactions]=useState<Transaction[]>([]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [query,setQuery]=useState("");
 const [memberDraft,setMemberDraft]=useState({full_name:"",email:"",phone:""});
 const [rewardDraft,setRewardDraft]=useState({name:"",description:"",points_cost:"",reward_type:"discount" as Reward["reward_type"],reward_value:"",stock_limit:""});
 const [pointsMember,setPointsMember]=useState<Member|null>(null);
 const [pointsAmount,setPointsAmount]=useState("");
 const [pointsReason,setPointsReason]=useState("");
 const [redeemMember,setRedeemMember]=useState<Member|null>(null);
 const [redeemReward,setRedeemReward]=useState("");

 const load=useCallback(async()=>{
  if(!supabase){setError("Supabase is not configured.");setLoading(false);return;}
  setLoading(true);setError("");
  try{
   const [m,r,t]=await Promise.all([
    supabase.from("up_loyalty_members").select("*").order("created_at",{ascending:false}),
    supabase.from("up_loyalty_rewards").select("*").order("created_at",{ascending:false}),
    supabase.from("up_loyalty_transactions").select("*").order("created_at",{ascending:false}).limit(100)
   ]);
   if(m.error)throw m.error;if(r.error)throw r.error;if(t.error)throw t.error;
   setMembers((m.data||[]) as Member[]);setRewards((r.data||[]) as Reward[]);setTransactions((t.data||[]) as Transaction[]);
  }catch(e){setError("Unable to load loyalty data. If this is the first setup, run migration 202701030003_up_loyalty_rewards.sql in Supabase. "+errorText(e));}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{void load();},[load]);
 const filtered=useMemo(()=>members.filter(m=>[m.full_name,m.email||"",m.phone||""].join(" ").toLowerCase().includes(query.toLowerCase())),[members,query]);
 const totalPoints=members.reduce((n,m)=>n+m.points_balance,0);
 const activeRewards=rewards.filter(r=>r.is_active&&(r.stock_limit===null||r.redeemed_count<r.stock_limit)).length;
 const memberName=(id:string)=>members.find(m=>m.id===id)?.full_name||"Unknown member";

 async function addMember(){
  if(!supabase||busy)return;
  if(!memberDraft.full_name.trim()){setError("Enter the member’s full name.");return;}
  setBusy(true);setError("");setNotice("");
  const {error:e}=await supabase.from("up_loyalty_members").insert({full_name:memberDraft.full_name.trim(),email:memberDraft.email.trim()||null,phone:memberDraft.phone.trim()||null});
  if(e)setError(errorText(e));else{setNotice("Loyalty member added.");setMemberDraft({full_name:"",email:"",phone:""});await load();}
  setBusy(false);
 }
 async function addReward(){
  if(!supabase||busy)return;
  const cost=Number(rewardDraft.points_cost),value=Number(rewardDraft.reward_value||0),stock=rewardDraft.stock_limit.trim()===""?null:Number(rewardDraft.stock_limit);
  if(!rewardDraft.name.trim()||!Number.isInteger(cost)||cost<=0||!Number.isFinite(value)||value<0||(stock!==null&&(!Number.isInteger(stock)||stock<0))){setError("Enter a reward name, a positive whole-number points cost, and valid optional values.");return;}
  setBusy(true);setError("");setNotice("");
  const {error:e}=await supabase.from("up_loyalty_rewards").insert({name:rewardDraft.name.trim(),description:rewardDraft.description.trim(),points_cost:cost,reward_type:rewardDraft.reward_type,reward_value:value,stock_limit:stock});
  if(e)setError(errorText(e));else{setNotice("Reward created.");setRewardDraft({name:"",description:"",points_cost:"",reward_type:"discount",reward_value:"",stock_limit:""});await load();}
  setBusy(false);
 }
 async function adjustPoints(){
  if(!supabase||!pointsMember||busy)return;
  const amount=Number(pointsAmount);
  if(!Number.isInteger(amount)||amount===0){setError("Enter a non-zero whole number of points.");return;}
  setBusy(true);setError("");setNotice("");
  const {error:e}=await supabase.rpc("up_loyalty_adjust_points",{p_member_id:pointsMember.id,p_points:amount,p_description:pointsReason.trim()||"Manual points adjustment"});
  if(e)setError(errorText(e));else{setNotice(`${amount>0?"Awarded":"Deducted"} ${Math.abs(amount)} points for ${pointsMember.full_name}.`);setPointsMember(null);setPointsAmount("");setPointsReason("");await load();}
  setBusy(false);
 }
 async function redeem(){
  if(!supabase||!redeemMember||!redeemReward||busy)return;
  setBusy(true);setError("");setNotice("");
  const {error:e}=await supabase.rpc("up_loyalty_redeem_reward",{p_member_id:redeemMember.id,p_reward_id:redeemReward});
  if(e)setError(errorText(e));else{setNotice("Reward redemption recorded and points deducted.");setRedeemMember(null);setRedeemReward("");await load();}
  setBusy(false);
 }
 async function toggleReward(reward:Reward){
  if(!supabase||busy)return;setBusy(true);setError("");setNotice("");
  const {error:e}=await supabase.from("up_loyalty_rewards").update({is_active:!reward.is_active,updated_at:new Date().toISOString()}).eq("id",reward.id);
  if(e)setError(errorText(e));else{setNotice(reward.is_active?"Reward deactivated.":"Reward activated.");await load();}setBusy(false);
 }

 return <section className="mt-8 space-y-5">
  <div className="grid gap-3 sm:grid-cols-3">
   <article className="rounded-xl border border-sky-400/20 bg-gradient-to-br from-sky-400/[.12] to-[#151310] p-4"><div className="flex items-center justify-between text-[9px] font-bold tracking-widest text-sky-200/70">TOTAL MEMBERS<Users size={18} className="text-sky-300"/></div><p className="mt-3 font-serif text-3xl">{members.length}</p><p className="mt-1 text-[10px] text-white/40">Registered loyalty members</p></article>
   <article className="rounded-xl border border-amber-400/20 bg-gradient-to-br from-amber-400/[.12] to-[#151310] p-4"><div className="flex items-center justify-between text-[9px] font-bold tracking-widest text-amber-200/70">POINTS OUTSTANDING<Coins size={18} className="text-amber-300"/></div><p className="mt-3 font-serif text-3xl">{totalPoints.toLocaleString()}</p><p className="mt-1 text-[10px] text-white/40">Current points held by members</p></article>
   <article className="rounded-xl border border-emerald-400/20 bg-gradient-to-br from-emerald-400/[.12] to-[#151310] p-4"><div className="flex items-center justify-between text-[9px] font-bold tracking-widest text-emerald-200/70">ACTIVE REWARDS<Gift size={18} className="text-emerald-300"/></div><p className="mt-3 font-serif text-3xl">{activeRewards}</p><p className="mt-1 text-[10px] text-white/40">Available to redeem</p></article>
  </div>
  <div className="flex flex-wrap items-center justify-between gap-3 border border-white/[.09] bg-[#151310] p-4">
   <div className="flex flex-wrap gap-1">{([{id:"members",label:"Members",icon:Users},{id:"rewards",label:"Rewards",icon:Gift},{id:"activity",label:"Points activity",icon:History}] as const).map(x=>{const Icon=x.icon;return <button key={x.id} onClick={()=>setTab(x.id)} className={`flex items-center gap-2 px-4 py-2.5 text-[10px] font-bold tracking-wider ${tab===x.id?"bg-[#c8a66a] text-[#17130d]":"text-white/50 hover:bg-white/5"}`}><Icon size={14}/>{x.label}</button>})}</div>
   <button onClick={()=>void load()} className="flex items-center gap-2 border border-white/10 px-3 py-2.5 text-[10px] text-white/55"><RefreshCw size={13}/> Refresh</button>
  </div>
  {error&&<p role="alert" className="border border-red-400/25 bg-red-500/[.06] p-3 text-xs text-red-200">{error}</p>}
  {notice&&<p role="status" className="border border-emerald-400/20 bg-emerald-500/[.06] p-3 text-xs text-emerald-200">{notice}</p>}
  {loading?<div className="border border-white/10 bg-[#151310] py-14 text-center text-xs text-white/40"><RefreshCw size={16} className="mx-auto mb-3 animate-spin"/>Loading loyalty programme…</div>:tab==="members"?<>
   <section className="rounded-xl border border-white/10 bg-[#151310] p-5">
    <div className="mb-4 flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-400/10 text-sky-300"><Users size={19}/></div><div><p className="text-xs font-semibold">Register a loyalty member</p><p className="mt-1 text-[10px] text-white/40">Create a member record and start their points balance at zero.</p></div></div>
    <div className="grid gap-3 sm:grid-cols-3"><label className="text-[9px] font-bold tracking-widest text-white/45">FULL NAME<input value={memberDraft.full_name} onChange={e=>setMemberDraft({...memberDraft,full_name:e.target.value})} placeholder="Customer name" className="mt-2 w-full border border-white/10 bg-[#0c0b0a] p-3 text-xs text-white"/></label><label className="text-[9px] font-bold tracking-widest text-white/45">EMAIL<input type="email" value={memberDraft.email} onChange={e=>setMemberDraft({...memberDraft,email:e.target.value})} placeholder="name@email.com" className="mt-2 w-full border border-white/10 bg-[#0c0b0a] p-3 text-xs text-white"/></label><label className="text-[9px] font-bold tracking-widest text-white/45">PHONE<input value={memberDraft.phone} onChange={e=>setMemberDraft({...memberDraft,phone:e.target.value})} placeholder="+234…" className="mt-2 w-full border border-white/10 bg-[#0c0b0a] p-3 text-xs text-white"/></label></div>
    <button disabled={busy||!memberDraft.full_name.trim()} onClick={()=>void addMember()} className="mt-4 flex items-center gap-2 bg-[#c8a66a] px-4 py-3 text-[9px] font-extrabold tracking-widest text-[#17130d] disabled:opacity-40"><Plus size={14}/> ADD MEMBER</button>
   </section>
   <section className="rounded-xl border border-white/10 bg-[#151310] p-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold">Member directory</p><p className="mt-1 text-[10px] text-white/40">Award points, check balances and redeem rewards.</p></div><label className="flex items-center gap-2 border border-white/10 px-3 py-2"><Search size={13} className="text-white/40"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search members" className="w-36 bg-transparent text-[10px] outline-none"/></label></div>
    {filtered.length===0?<p className="py-10 text-center text-xs text-white/35">No members found.</p>:<div className="grid gap-3 lg:grid-cols-2">{filtered.map(m=><article key={m.id} className="rounded-lg border border-white/[.08] bg-white/[.025] p-4"><div className="flex items-start gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#c8a66a]/15 text-[#e4c58e]"><Star size={17}/></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{m.full_name}</p><p className="mt-1 text-[10px] text-white/40">{m.email||"No email"} · {m.phone||"No phone"}</p><p className="mt-2 text-[10px] text-white/35">Joined {new Date(m.joined_at).toLocaleDateString()}</p></div><span className={`rounded-full px-2 py-1 text-[8px] font-bold ${m.member_status==="active"?"bg-emerald-400/10 text-emerald-300":"bg-rose-400/10 text-rose-300"}`}>{m.member_status.toUpperCase()}</span></div><div className="mt-4 flex items-end justify-between border-t border-white/[.07] pt-3"><div><p className="text-[9px] tracking-widest text-white/35">AVAILABLE POINTS</p><p className="mt-1 font-serif text-2xl text-[#e4c58e]">{m.points_balance.toLocaleString()}</p></div><div className="text-right"><p className="text-[9px] tracking-widest text-white/35">LIFETIME EARNED</p><p className="mt-1 text-sm text-white/65">{m.lifetime_points.toLocaleString()}</p></div></div><div className="mt-3 flex flex-wrap gap-2"><button onClick={()=>setPointsMember(m)} className="flex items-center gap-1.5 border border-emerald-400/20 bg-emerald-400/[.06] px-3 py-2 text-[9px] text-emerald-200"><Coins size={12}/> Adjust points</button><button onClick={()=>{setRedeemMember(m);setRedeemReward("");}} className="flex items-center gap-1.5 border border-violet-400/20 bg-violet-400/[.06] px-3 py-2 text-[9px] text-violet-200"><TicketCheck size={12}/> Redeem reward</button></div></article>)}</div>}
   </section>
  </>:tab==="rewards"?<>
   <section className="rounded-xl border border-white/10 bg-[#151310] p-5">
    <div className="mb-4 flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-400/10 text-violet-300"><Gift size={19}/></div><div><p className="text-xs font-semibold">Create a reward</p><p className="mt-1 text-[10px] text-white/40">Set its points cost, type and optional stock limit.</p></div></div>
    <div className="grid gap-3 sm:grid-cols-2"><label className="text-[9px] font-bold tracking-widest text-white/45">REWARD NAME<input value={rewardDraft.name} onChange={e=>setRewardDraft({...rewardDraft,name:e.target.value})} placeholder="e.g. ₦5,000 dining voucher" className="mt-2 w-full border border-white/10 bg-[#0c0b0a] p-3 text-xs text-white"/></label><label className="text-[9px] font-bold tracking-widest text-white/45">POINTS REQUIRED<input type="number" min="1" step="1" value={rewardDraft.points_cost} onChange={e=>setRewardDraft({...rewardDraft,points_cost:e.target.value})} placeholder="e.g. 500" className="mt-2 w-full border border-white/10 bg-[#0c0b0a] p-3 text-xs text-white"/></label><label className="text-[9px] font-bold tracking-widest text-white/45">REWARD TYPE<select value={rewardDraft.reward_type} onChange={e=>setRewardDraft({...rewardDraft,reward_type:e.target.value as Reward["reward_type"]})} className="mt-2 w-full border border-white/10 bg-[#0c0b0a] p-3 text-xs text-white"><option value="discount">Discount / voucher</option><option value="free_item">Complimentary food or drink</option><option value="experience">Dining experience</option></select></label><label className="text-[9px] font-bold tracking-widest text-white/45">VALUE (₦, OPTIONAL)<input type="number" min="0" step="1" value={rewardDraft.reward_value} onChange={e=>setRewardDraft({...rewardDraft,reward_value:e.target.value})} placeholder="0" className="mt-2 w-full border border-white/10 bg-[#0c0b0a] p-3 text-xs text-white"/></label><label className="text-[9px] font-bold tracking-widest text-white/45">STOCK LIMIT (OPTIONAL)<input type="number" min="0" step="1" value={rewardDraft.stock_limit} onChange={e=>setRewardDraft({...rewardDraft,stock_limit:e.target.value})} placeholder="Unlimited" className="mt-2 w-full border border-white/10 bg-[#0c0b0a] p-3 text-xs text-white"/></label><label className="text-[9px] font-bold tracking-widest text-white/45">DESCRIPTION<input value={rewardDraft.description} onChange={e=>setRewardDraft({...rewardDraft,description:e.target.value})} placeholder="What does the member receive?" className="mt-2 w-full border border-white/10 bg-[#0c0b0a] p-3 text-xs text-white"/></label></div>
    <button disabled={busy||!rewardDraft.name.trim()||!rewardDraft.points_cost} onClick={()=>void addReward()} className="mt-4 flex items-center gap-2 bg-[#c8a66a] px-4 py-3 text-[9px] font-extrabold tracking-widest text-[#17130d] disabled:opacity-40"><Plus size={14}/> CREATE REWARD</button>
   </section>
   <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{rewards.map(r=><article key={r.id} className="border border-white/10 bg-[#151310] p-5"><div className="flex items-start justify-between gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-400/10 text-amber-300"><Award size={18}/></div><span className={`rounded-full px-2 py-1 text-[8px] font-bold ${r.is_active?"bg-emerald-400/10 text-emerald-300":"bg-white/10 text-white/40"}`}>{r.is_active?"ACTIVE":"INACTIVE"}</span></div><h3 className="mt-4 text-sm font-semibold">{r.name}</h3><p className="mt-1 min-h-8 text-[10px] text-white/40">{r.description||"No description provided."}</p><p className="mt-4 font-serif text-2xl text-[#e4c58e]">{r.points_cost.toLocaleString()} <span className="font-sans text-[9px] tracking-widest text-white/35">POINTS</span></p><div className="mt-3 flex justify-between text-[10px] text-white/40"><span>{r.reward_type.replace("_"," ")}</span><span>{r.stock_limit===null?"Unlimited":`${Math.max(0,r.stock_limit-r.redeemed_count)} left`}</span></div>{r.reward_value>0&&<p className="mt-2 text-xs text-white/60">{money(r.reward_value)}</p>}<button disabled={busy} onClick={()=>void toggleReward(r)} className="mt-4 border border-white/15 px-3 py-2 text-[9px] text-white/60">{r.is_active?"DEACTIVATE":"ACTIVATE"}</button></article>)}</div>
   {rewards.length===0&&<div className="border border-white/10 bg-[#151310] py-12 text-center text-xs text-white/35">No rewards created yet.</div>}
  </>:<section className="border border-white/10 bg-[#151310] p-5"><div className="mb-4 flex items-center gap-2"><History size={16} className="text-[#c8a66a]"/><p className="text-xs font-semibold">Points and redemption history</p></div>{transactions.length===0?<p className="py-10 text-center text-xs text-white/35">No loyalty activity recorded yet.</p>:<div className="space-y-2">{transactions.map(t=><div key={t.id} className="flex items-center gap-3 border-b border-white/[.06] py-3 last:border-0"><div className={`flex h-9 w-9 items-center justify-center rounded-lg ${t.points_change>0?"bg-emerald-400/10 text-emerald-300":"bg-rose-400/10 text-rose-300"}`}>{t.points_change>0?<ArrowUpRight size={16}/>:<ArrowDownRight size={16}/>}</div><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{memberName(t.member_id)}</p><p className="mt-1 text-[10px] text-white/40">{t.description} · {new Date(t.created_at).toLocaleString()}</p></div><p className={`text-xs font-bold tabular-nums ${t.points_change>0?"text-emerald-300":"text-rose-300"}`}>{t.points_change>0?"+":""}{t.points_change.toLocaleString()} pts</p></div>)}</div>}</section>}
  {pointsMember&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"><div className="w-full max-w-md border border-[#c8a66a]/30 bg-[#171512] p-5"><div className="flex items-center justify-between"><h3 className="font-serif text-xl">Adjust points</h3><button onClick={()=>setPointsMember(null)}><X size={18}/></button></div><p className="mt-2 text-xs text-white/45">{pointsMember.full_name} · Current balance {pointsMember.points_balance.toLocaleString()}</p><label className="mt-5 block text-[9px] font-bold tracking-widest text-white/45">POINTS (+ TO AWARD, − TO DEDUCT)<input type="number" step="1" value={pointsAmount} onChange={e=>setPointsAmount(e.target.value)} placeholder="e.g. 100 or -50" className="mt-2 w-full border border-white/10 bg-[#0c0b0a] p-3 text-sm text-white"/></label><label className="mt-4 block text-[9px] font-bold tracking-widest text-white/45">REASON<input value={pointsReason} onChange={e=>setPointsReason(e.target.value)} placeholder="Purchase, correction, promotion…" className="mt-2 w-full border border-white/10 bg-[#0c0b0a] p-3 text-sm text-white"/></label><div className="mt-5 flex justify-end gap-2"><button onClick={()=>setPointsMember(null)} className="border border-white/15 px-4 py-2 text-xs">Cancel</button><button disabled={busy||!pointsAmount||Number(pointsAmount)===0} onClick={()=>void adjustPoints()} className="flex items-center gap-2 bg-[#c8a66a] px-4 py-2 text-xs font-bold text-black disabled:opacity-40"><Save size={13}/> Confirm</button></div></div></div>}
  {redeemMember&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"><div className="w-full max-w-md border border-violet-300/25 bg-[#171512] p-5"><div className="flex items-center justify-between"><h3 className="font-serif text-xl">Redeem reward</h3><button onClick={()=>setRedeemMember(null)}><X size={18}/></button></div><p className="mt-2 text-xs text-white/45">{redeemMember.full_name} · {redeemMember.points_balance.toLocaleString()} points available</p><label className="mt-5 block text-[9px] font-bold tracking-widest text-white/45">CHOOSE REWARD<select value={redeemReward} onChange={e=>setRedeemReward(e.target.value)} className="mt-2 w-full border border-white/10 bg-[#0c0b0a] p-3 text-xs text-white"><option value="">Select a reward</option>{rewards.filter(r=>r.is_active&&r.points_cost<=redeemMember.points_balance&&(r.stock_limit===null||r.redeemed_count<r.stock_limit)).map(r=><option key={r.id} value={r.id}>{r.name} — {r.points_cost} points</option>)}</select></label><div className="mt-5 flex justify-end gap-2"><button onClick={()=>setRedeemMember(null)} className="border border-white/15 px-4 py-2 text-xs">Cancel</button><button disabled={busy||!redeemReward} onClick={()=>void redeem()} className="bg-violet-300 px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-40">CONFIRM REDEMPTION</button></div></div></div>}
 </section>;
}
