"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { ShieldCheck, UserPlus, Save, RefreshCw, UserX, KeyRound } from "lucide-react";

const sections = [
  ["orders","Orders"],["menu","Menu management"],["reservations","Reservations"],["events","Events & experiences"],
  ["customers","Customers"],["gallery","Gallery"],["loyalty","Loyalty & rewards"],["reports","Sales reports"],["settings","Settings"]
] as const;
type Section = typeof sections[number][0];
type Permissions = Record<string,{view:boolean;edit:boolean}>;
type Staff = {user_id:string;username:string;role:string;is_active:boolean;permissions:Permissions;created_at:string};
const blankPermissions = ():Permissions => Object.fromEntries(sections.map(([key])=>[key,{view:false,edit:false}]));

export default function StaffAccessManager() {
  const [staff,setStaff]=useState<Staff[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [username,setUsername]=useState("");
  const [password,setPassword]=useState("");
  const [permissions,setPermissions]=useState<Permissions>(blankPermissions);
  const [editing,setEditing]=useState<string|null>(null);
  const [draft,setDraft]=useState<Permissions>(blankPermissions);
  const [resetUser,setResetUser]=useState<string|null>(null);
  const [newPassword,setNewPassword]=useState("");

  const request=useCallback(async (method:"GET"|"POST"|"PATCH",body?:unknown)=>{
    if(!supabase) throw new Error("Supabase is not configured.");
    const {data:{session}}=await supabase.auth.getSession();
    if(!session?.access_token) throw new Error("Please sign in again.");
    const response=await fetch("/api/admin/staff",{method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},...(body?{body:JSON.stringify(body)}:{})});
    const result=await response.json();
    if(!response.ok) throw new Error(result.error||"Request failed.");
    return result;
  },[]);
  const load=useCallback(async()=>{setLoading(true);setError("");try{const result=await request("GET");setStaff(result.staff||[]);}catch(e){setError(e instanceof Error?e.message:"Unable to load staff.");}finally{setLoading(false);}},[request]);
  useEffect(()=>{void load();},[load]);
  function toggle(setter:(v:Permissions)=>void,current:Permissions,key:string,field:"view"|"edit"){
    const row=current[key]||{view:false,edit:false};const next={...row,[field]:!row[field]};
    if(field==="edit"&&next.edit)next.view=true;
    if(field==="view"&&!next.view)next.edit=false;
    setter({...current,[key]:next});
  }
  async function create(){setBusy(true);setError("");setNotice("");try{await request("POST",{username,password,permissions});setUsername("");setPassword("");setPermissions(blankPermissions());setNotice("Staff account created.");await load();}catch(e){setError(e instanceof Error?e.message:"Unable to create account.");}finally{setBusy(false);}}
  async function save(userId:string){setBusy(true);setError("");try{await request("PATCH",{userId,permissions:draft});setNotice("Permissions saved.");setEditing(null);await load();}catch(e){setError(e instanceof Error?e.message:"Unable to save permissions.");}finally{setBusy(false);}}
  async function activate(userId:string,is_active:boolean){setBusy(true);try{await request("PATCH",{userId,is_active});setNotice(is_active?"Staff account activated.":"Staff account suspended.");await load();}catch(e){setError(e instanceof Error?e.message:"Unable to update account.");}finally{setBusy(false);}}
  async function reset(){if(!resetUser)return;setBusy(true);try{await request("PATCH",{userId:resetUser,password:newPassword});setNotice("Password reset.");setResetUser(null);setNewPassword("");}catch(e){setError(e instanceof Error?e.message:"Unable to reset password.");}finally{setBusy(false);}}
  const permissionGrid=(value:Permissions,setter:(v:Permissions)=>void)=><div className="mt-3 grid gap-2 sm:grid-cols-2">{sections.map(([key,label])=>{const row=value[key]||{view:false,edit:false};return <div key={key} className="flex items-center justify-between gap-2 border border-white/10 px-3 py-2"><span className="text-xs text-white/75">{label}</span><div className="flex gap-3 text-[10px]"><label className="flex items-center gap-1"><input type="checkbox" checked={row.view} onChange={()=>toggle(setter,value,key,"view")}/> View</label><label className="flex items-center gap-1"><input type="checkbox" checked={row.edit} onChange={()=>toggle(setter,value,key,"edit")}/> Edit</label></div></div>})}</div>;
  return <div className="mt-8 space-y-6">
    <section className="border border-white/10 bg-[#151310] p-5 sm:p-6"><div className="flex items-center gap-3"><ShieldCheck className="text-[#c8a66a]"/><div><h2 className="text-sm font-semibold">Staff access control</h2><p className="mt-1 text-[10px] text-white/40">Create accounts and grant access only to the areas each person needs.</p></div></div>
      {error&&<p className="mt-4 border border-red-400/30 p-3 text-xs text-red-200">{error}</p>}{notice&&<p className="mt-4 border border-emerald-400/20 p-3 text-xs text-emerald-200">{notice}</p>}
      <div className="mt-5 grid gap-3 sm:grid-cols-2"><label className="text-[10px] text-white/55">USERNAME<input value={username} onChange={e=>setUsername(e.target.value)} placeholder="e.g. floor_manager" className="mt-2 w-full border border-white/15 bg-[#0c0b0a] p-3 text-sm text-white"/></label><label className="text-[10px] text-white/55">TEMPORARY PASSWORD<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" className="mt-2 w-full border border-white/15 bg-[#0c0b0a] p-3 text-sm text-white"/></label></div>
      <div className="mt-5"><p className="text-[10px] font-bold tracking-widest text-[#c8a66a]">NEW STAFF PERMISSIONS</p>{permissionGrid(permissions,setPermissions)}</div>
      <button disabled={busy||!username.trim()||password.length<8} onClick={()=>void create()} className="mt-5 flex items-center gap-2 bg-[#c8a66a] px-5 py-3 text-xs font-bold text-black disabled:opacity-40"><UserPlus size={15}/> CREATE STAFF ACCOUNT</button>
    </section>
    <section className="border border-white/10 bg-[#151310] p-5 sm:p-6"><div className="flex items-center justify-between"><div><h2 className="text-sm font-semibold">Staff accounts</h2><p className="mt-1 text-[10px] text-white/40">Manage access, permissions and account status.</p></div><button onClick={()=>void load()} className="flex items-center gap-2 text-[10px] text-white/50"><RefreshCw size={13}/> Refresh</button></div>
      {loading?<p className="py-8 text-xs text-white/40">Loading staff…</p>:staff.length===0?<p className="py-8 text-xs text-white/40">No staff accounts have been created yet.</p>:<div className="mt-4 space-y-3">{staff.map(person=><article key={person.user_id} className="border border-white/10 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold">{person.username}</p><p className="mt-1 text-[10px] text-white/40">{person.role==="super_admin"?"Super Admin":"Staff Admin"} · {new Date(person.created_at).toLocaleDateString()}</p></div><span className={person.is_active?"text-[10px] text-emerald-300":"text-[10px] text-red-300"}>{person.is_active?"ACTIVE":"SUSPENDED"}</span></div>
        {person.role==="staff"&&<><div className="mt-3 flex flex-wrap gap-2"><button onClick={()=>{setEditing(editing===person.user_id?null:person.user_id);setDraft(person.permissions||blankPermissions());}} className="border border-white/15 px-3 py-2 text-[10px] text-white/70"><Save size={12} className="mr-1 inline"/> {editing===person.user_id?"Close permissions":"Manage permissions"}</button><button onClick={()=>activate(person.user_id,!person.is_active)} disabled={busy} className="border border-white/15 px-3 py-2 text-[10px] text-white/70"><UserX size={12} className="mr-1 inline"/> {person.is_active?"Suspend":"Activate"}</button><button onClick={()=>setResetUser(person.user_id)} className="border border-white/15 px-3 py-2 text-[10px] text-white/70"><KeyRound size={12} className="mr-1 inline"/> Reset password</button></div>
          {editing===person.user_id&&<div className="mt-4 border-t border-white/10 pt-3"><p className="text-[10px] font-bold tracking-widest text-[#c8a66a]">MODULE PERMISSIONS</p>{permissionGrid(draft,setDraft)}<button disabled={busy} onClick={()=>void save(person.user_id)} className="mt-4 bg-[#c8a66a] px-4 py-2 text-[10px] font-bold text-black">SAVE PERMISSIONS</button></div>}
        </>}
      </article>)}</div>}
    </section>
    {resetUser&&<div className="border border-[#c8a66a]/30 bg-[#151310] p-4"><p className="text-xs font-semibold">Reset staff password</p><input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="New password (8+ characters)" className="mt-3 w-full border border-white/15 bg-[#0c0b0a] p-3 text-sm"/><div className="mt-3 flex gap-2"><button onClick={()=>void reset()} disabled={busy||newPassword.length<8} className="bg-[#c8a66a] px-4 py-2 text-[10px] font-bold text-black disabled:opacity-40">RESET PASSWORD</button><button onClick={()=>setResetUser(null)} className="border border-white/15 px-4 py-2 text-[10px]">CANCEL</button></div></div>}
  </div>;
}
