"use client";

import { FormEvent, useState } from "react";
import SiteLayout from "@/components/site-layout";
import { supabase, supabaseConfigured } from "@/lib/supabase";

export default function AdminEntryPage() {
  const [username, setUsername] = useState("Dejurist");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabaseConfigured || !supabase) {
      setMessage("Staff access is not connected yet. Supabase must be configured first.");
      return;
    }
    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      setMessage("Enter a valid username.");
      return;
    }
    setBusy(true);
    try {
      const authAlias = cleanUsername + "@members.upsfinedining.invalid";
      const { data, error } = await supabase.auth.signInWithPassword({ email: authAlias, password });
      if (error) throw error;
      if (!data.user) throw new Error("We could not verify this account.");
      const { data: admin, error: adminError } = await supabase
        .from("admin_users").select("role,is_active").eq("user_id", data.user.id).maybeSingle();
      if (adminError) throw adminError;
      if (!admin || !admin.is_active) {
        await supabase.auth.signOut();
        throw new Error("This account has not been granted active staff access. Contact the Super Admin.");
      }
      window.location.href = admin.role === "super_admin" ? "/admin/dashboard" : "/admin/staff";
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign-in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <SiteLayout>
    <section className="container min-h-[70vh] py-20">
      <div className="mx-auto max-w-lg border border-[#c8a66a]/35 bg-[#191715] p-7 sm:p-10">
        <p className="noir-kicker">UP’S STAFF ACCESS</p>
        <h1 className="mt-4 font-serif text-4xl">Administration<br/><em>portal.</em></h1>
        <p className="mt-3 text-sm leading-6 text-white/55">Sign in with an account authorised by the Super Admin.</p>
        <form onSubmit={submit} className="mt-8 grid gap-4">
          <label className="text-[9px] font-bold tracking-[.14em] text-white/60">USERNAME
            <input required autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} className="mt-2 w-full border border-white/15 bg-[#11100f] px-4 py-3 text-sm text-white outline-none focus:border-[#c8a66a]"/>
          </label>
          <label className="text-[9px] font-bold tracking-[.14em] text-white/60">PASSWORD
            <input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password" className="mt-2 w-full border border-white/15 bg-[#11100f] px-4 py-3 text-sm text-white outline-none focus:border-[#c8a66a]"/>
          </label>
          <button disabled={busy} className="noir-gold-button mt-2 w-full disabled:opacity-60">{busy ? "SIGNING IN…" : "STAFF SIGN IN"}</button>
          {message && <p role="status" className="border border-[#c8a66a]/25 bg-[#c8a66a]/[.06] p-3 text-xs leading-5 text-[#d9bd8c]">{message}</p>}
        </form>
      </div>
    </section>
  </SiteLayout>;
}
