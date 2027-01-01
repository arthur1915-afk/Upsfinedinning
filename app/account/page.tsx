"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import SiteLayout from "@/components/site-layout";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Mode = "signin" | "register";

export default function AccountPage() {
  const [mode, setMode] = useState<Mode>("register");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabaseConfigured || !supabase) {
      setMessage("Membership is being connected. Please try again once the loyalty service is configured.");
      return;
    }
    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      setMessage("Choose a username of 3–24 characters using letters, numbers or underscores.");
      return;
    }
    if (password.length < 8) {
      setMessage("Your password must be at least 8 characters.");
      return;
    }
    if (mode === "register" && password !== confirm) {
      setMessage("Your passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      // Supabase Auth uses an internal, non-deliverable alias for username login.
      // The customer's real contact email is saved separately in user metadata.
      const authAlias = cleanUsername + "@members.upsfinedinning.invalid";
      if (mode === "register") {
        const { error } = await supabase.auth.signUp({
          email: authAlias,
          password,
          options: { data: { username: cleanUsername, contact_email: email.trim().toLowerCase() } },
        });
        if (error) throw error;
        setMessage("Your account has been created. You can now sign in.");
        setMode("signin");
        setPassword("");
        setConfirm("");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: authAlias, password });
        if (error) throw error;
        window.location.href = "/members";
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We could not complete that request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <SiteLayout>
    <section className="container min-h-[70vh] py-20">
      <div className="mx-auto max-w-lg border border-[#c8a66a]/35 bg-[#191715] p-7 sm:p-10">
        <p className="noir-kicker">UP’S LOYALTY & REWARDS</p>
        <h1 className="mt-4 font-serif text-4xl">{mode === "signin" ? "Welcome back." : "Join the circle."}</h1>
        <p className="mt-3 text-sm leading-6 text-white/55">{mode === "signin" ? "Sign in to view your membership and rewards." : "Create your membership account and start your journey with UP’S."}</p>
        <div className="mt-7 flex border border-white/10">
          <button type="button" onClick={() => {setMode("signin");setMessage("");}} className={`flex-1 py-3 text-[9px] font-bold tracking-[.16em] ${mode === "signin" ? "bg-[#c8a66a] text-[#171411]" : "text-white/60"}`}>SIGN IN</button>
          <button type="button" onClick={() => {setMode("register");setMessage("");}} className={`flex-1 border-l border-white/10 py-3 text-[9px] font-bold tracking-[.16em] ${mode === "register" ? "bg-[#c8a66a] text-[#171411]" : "text-white/60"}`}>CREATE ACCOUNT</button>
        </div>
        <form onSubmit={submit} className="mt-7 grid gap-4">
          <label className="text-[9px] font-bold tracking-[.14em] text-white/60">USERNAME
            <input required autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Your username" className="mt-2 w-full border border-white/15 bg-[#11100f] px-4 py-3 text-sm text-white outline-none focus:border-[#c8a66a]"/>
          </label>
          {mode === "register" && <label className="text-[9px] font-bold tracking-[.14em] text-white/60">EMAIL ADDRESS
            <input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" className="mt-2 w-full border border-white/15 bg-[#11100f] px-4 py-3 text-sm text-white outline-none focus:border-[#c8a66a]"/>
          </label>}
          <label className="text-[9px] font-bold tracking-[.14em] text-white/60">PASSWORD
            <input required type="password" minLength={8} autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" className="mt-2 w-full border border-white/15 bg-[#11100f] px-4 py-3 text-sm text-white outline-none focus:border-[#c8a66a]"/>
          </label>
          {mode === "register" && <label className="text-[9px] font-bold tracking-[.14em] text-white/60">CONFIRM PASSWORD
            <input required type="password" minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Enter password again" className="mt-2 w-full border border-white/15 bg-[#11100f] px-4 py-3 text-sm text-white outline-none focus:border-[#c8a66a]"/>
          </label>}
          <button disabled={busy} className="noir-gold-button mt-2 w-full disabled:cursor-wait disabled:opacity-60">{busy ? "PLEASE WAIT…" : mode === "signin" ? "SIGN IN" : "CREATE MEMBERSHIP"}</button>
          {message && <p role="status" className="border border-[#c8a66a]/25 bg-[#c8a66a]/[.06] p-3 text-xs leading-5 text-[#d9bd8c]">{message}</p>}
        </form>
        <p className="mt-6 text-center text-[10px] text-white/40">By continuing, you agree to use your account responsibly.</p>
        <Link href="/members" className="noir-text-link">Back to rewards</Link>
      </div>
    </section>
  </SiteLayout>;
}
