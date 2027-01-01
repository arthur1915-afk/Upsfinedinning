"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SiteLayout from "@/components/site-layout";
import { supabase } from "@/lib/supabase";

type Staff = { user_id: string; username: string; role: string; is_active: boolean; created_at: string };

export default function AdminDashboardPage() {
  const router = useRouter();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [resetPasswords, setResetPasswords] = useState<Record<string, string>>({});

  const request = useCallback(async (method: "GET" | "POST" | "PATCH", body?: unknown) => {
    const { data } = await supabase!.auth.getSession();
    const token = data.session?.access_token;
    if (!token) { router.replace("/admin"); throw new Error("Please sign in again."); }
    const response = await fetch("/api/admin/staff", {
      method,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: body ? JSON.stringify(body) : undefined
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Request failed.");
    return result;
  }, [router]);

  const load = useCallback(async () => {
    try { const result = await request("GET"); setStaff(result.staff || []); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load staff."); }
  }, [request]);

  useEffect(() => { if (!supabase) { setMessage("Supabase is not configured."); return; } void load(); }, [load]);

  async function createStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      await request("POST", { username, password });
      setUsername(""); setPassword(""); setMessage("Staff account created successfully."); await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not create account."); }
    finally { setBusy(false); }
  }

  async function updateStaff(userId: string, body: Record<string, unknown>) {
    setBusy(true); setMessage("");
    try { await request("PATCH", { userId, ...body }); setMessage("Staff account updated."); await load(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not update account."); }
    finally { setBusy(false); }
  }

  async function signOut() {
    await supabase?.auth.signOut();
    router.replace("/admin");
  }

  return <SiteLayout>
    <section className="container min-h-screen py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="noir-kicker">UP’S FINE DINNING · CONTROL CENTRE</p><h1 className="mt-3 font-serif text-4xl">Admin dashboard.</h1><p className="mt-2 text-sm text-white/55">Manage staff access and account passwords.</p></div>
        <button onClick={signOut} className="border border-white/20 px-5 py-3 text-[10px] tracking-widest text-white/70">SIGN OUT</button>
      </div>
      <div className="mt-10 grid gap-8 lg:grid-cols-[.85fr_1.15fr]">
        <div className="border border-[#c8a66a]/30 bg-[#191715] p-6 sm:p-8">
          <p className="noir-kicker">STAFF MANAGEMENT</p><h2 className="mt-3 font-serif text-2xl">Create staff account</h2>
          <p className="mt-2 text-xs leading-5 text-white/50">Create a username and temporary password. Share the credentials securely with the staff member.</p>
          <form onSubmit={createStaff} className="mt-6 grid gap-4">
            <label className="text-[9px] tracking-widest text-white/60">USERNAME<input required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" value={username} onChange={e=>setUsername(e.target.value)} placeholder="e.g. kitchen01" className="mt-2 w-full border border-white/15 bg-[#11100f] px-4 py-3 text-sm text-white"/></label>
            <label className="text-[9px] tracking-widest text-white/60">TEMPORARY PASSWORD<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" className="mt-2 w-full border border-white/15 bg-[#11100f] px-4 py-3 text-sm text-white"/></label>
            <button disabled={busy} className="noir-gold-button w-full disabled:opacity-50">{busy ? "PLEASE WAIT…" : "CREATE STAFF ACCOUNT"}</button>
          </form>
        </div>
        <div className="border border-white/10 bg-[#191715] p-6 sm:p-8">
          <p className="noir-kicker">ACCESS DIRECTORY</p><h2 className="mt-3 font-serif text-2xl">Staff accounts</h2>
          <div className="mt-5 grid gap-3">
            {staff.length === 0 && <p className="text-sm text-white/45">No staff accounts found.</p>}
            {staff.map(person => <div key={person.user_id} className="border border-white/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold">{person.username}</p><p className="mt-1 text-[10px] tracking-widest text-white/45">{person.role.toUpperCase()} · {person.is_active ? "ACTIVE" : "SUSPENDED"}</p></div>
                <button disabled={busy} onClick={()=>updateStaff(person.user_id,{is_active:!person.is_active})} className="border border-[#c8a66a]/40 px-3 py-2 text-[9px] tracking-widest text-[#d9bd8c]">{person.is_active ? "SUSPEND" : "REACTIVATE"}</button>
              </div>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row"><input type="password" minLength={8} autoComplete="new-password" value={resetPasswords[person.user_id] || ""} onChange={e=>setResetPasswords(v=>({...v,[person.user_id]:e.target.value}))} placeholder="New password (8+ characters)" className="min-w-0 flex-1 border border-white/15 bg-[#11100f] px-3 py-2 text-xs text-white"/><button disabled={busy || (resetPasswords[person.user_id] || "").length < 8} onClick={async()=>{await updateStaff(person.user_id,{password:resetPasswords[person.user_id]});setResetPasswords(v=>({...v,[person.user_id]:""}));}} className="border border-white/20 px-4 py-2 text-[9px] tracking-widest text-white/70 disabled:opacity-40">RESET PASSWORD</button></div>
            </div>)}
          </div>
        </div>
      </div>
      {message && <p role="status" className="mt-6 border border-[#c8a66a]/30 bg-[#c8a66a]/[.06] p-4 text-sm text-[#d9bd8c]">{message}</p>}
    </section>
  </SiteLayout>;
}
