"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Save, RefreshCw, Store, Clock3, Phone, MapPin, Globe, CheckCircle2, AlertCircle } from "lucide-react";

type Settings = {
  restaurant_name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  country: string;
  opening_hours: string;
  online_ordering: boolean;
  reservations_enabled: boolean;
  events_enabled: boolean;
  loyalty_enabled: boolean;
  currency: string;
  timezone: string;
};
const defaults: Settings = {
  restaurant_name: "UP’S Fine Dining",
  phone: "",
  email: "",
  address: "",
  city: "Kaduna",
  country: "Nigeria",
  opening_hours: "",
  online_ordering: true,
  reservations_enabled: true,
  events_enabled: true,
  loyalty_enabled: true,
  currency: "NGN",
  timezone: "Africa/Lagos",
};

function Field({ label, value, onChange, placeholder = "", type = "text" }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string }) {
  return <label className="block"><span className="text-[9px] font-bold tracking-[.14em] text-white/45">{label}</span><input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className="mt-2 w-full border border-white/10 bg-[#100f0d] px-3 py-3 text-xs text-white outline-none placeholder:text-white/20 focus:border-[#c8a66a]" /></label>;
}

export default function RestaurantSettingsManager() {
  const [settings, setSettings] = useState<Settings>(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) { if (active) { setMessage("Supabase is not configured."); setIsError(true); setLoading(false); } return; }
      const { data, error } = await supabase.from("restaurant_settings").select("settings").eq("id", "main").maybeSingle();
      if (!active) return;
      if (error) {
        setMessage(error.message);
        setIsError(true);
      } else if (data?.settings && typeof data.settings === "object") {
        setSettings({ ...defaults, ...(data.settings as Partial<Settings>) });
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings(current => ({ ...current, [key]: value }));
    setMessage("");
  }

  async function save() {
    if (!supabase || saving) return;
    setSaving(true); setMessage(""); setIsError(false);
    const { error } = await supabase.from("restaurant_settings").upsert({ id: "main", settings, updated_at: new Date().toISOString() }, { onConflict: "id" });
    if (error) { setMessage("Could not save settings: " + error.message); setIsError(true); }
    else setMessage("Settings saved successfully.");
    setSaving(false);
  }

  const toggles: { key: keyof Settings; title: string; description: string }[] = [
    { key: "online_ordering", title: "Online ordering", description: "Allow guests to place orders through the website." },
    { key: "reservations_enabled", title: "Table reservations", description: "Allow guests to submit table booking requests." },
    { key: "events_enabled", title: "Events & experiences", description: "Show events and private dining experiences." },
    { key: "loyalty_enabled", title: "Loyalty programme", description: "Enable loyalty and rewards features." },
  ];

  return <section className="mt-8 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 border border-white/[.09] bg-[#151310] p-5">
      <div><p className="text-xs font-semibold">Restaurant configuration</p><p className="mt-1 text-[10px] text-white/40">Manage the information and guest-facing features for UP’S Fine Dining.</p></div>
      <button onClick={() => void save()} disabled={loading || saving} className="flex items-center gap-2 bg-[#c8a66a] px-4 py-3 text-[10px] font-bold tracking-widest text-[#17130e] disabled:opacity-50"><Save size={14}/>{saving ? "SAVING…" : "SAVE SETTINGS"}</button>
    </div>
    {message && <p role="status" className={`flex items-center gap-2 border p-3 text-xs ${isError ? "border-red-500/30 bg-red-950/20 text-red-200" : "border-emerald-500/20 bg-emerald-950/20 text-emerald-200"}`}>{isError ? <AlertCircle size={15}/> : <CheckCircle2 size={15}/>} {message}</p>}
    {loading ? <div className="border border-white/10 bg-[#151310] p-10 text-center text-xs text-white/40"><RefreshCw size={16} className="mx-auto mb-3 animate-spin"/>Loading restaurant settings…</div> : <>
      <section className="border border-white/[.09] bg-[#151310] p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3"><Store size={17} className="text-[#c8a66a]"/><div><p className="text-xs font-semibold">Restaurant details</p><p className="mt-1 text-[10px] text-white/35">Public identity and contact information.</p></div></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="RESTAURANT NAME" value={settings.restaurant_name} onChange={v=>update("restaurant_name",v)}/>
          <Field label="PHONE NUMBER" value={settings.phone} onChange={v=>update("phone",v)} placeholder="+234…"/>
          <Field label="CONTACT EMAIL" value={settings.email} onChange={v=>update("email",v)} placeholder="hello@example.com" type="email"/>
          <Field label="STREET ADDRESS" value={settings.address} onChange={v=>update("address",v)} placeholder="Restaurant address"/>
          <Field label="CITY" value={settings.city} onChange={v=>update("city",v)}/>
          <Field label="COUNTRY" value={settings.country} onChange={v=>update("country",v)}/>
        </div>
      </section>
      <section className="border border-white/[.09] bg-[#151310] p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3"><Clock3 size={17} className="text-[#c8a66a]"/><div><p className="text-xs font-semibold">Operating information</p><p className="mt-1 text-[10px] text-white/35">Opening hours and regional settings.</p></div></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="OPENING HOURS" value={settings.opening_hours} onChange={v=>update("opening_hours",v)} placeholder="Mon–Sun · 9:00 AM–11:00 PM"/>
          <label className="block"><span className="text-[9px] font-bold tracking-[.14em] text-white/45">CURRENCY</span><select value={settings.currency} onChange={e=>update("currency",e.target.value)} className="mt-2 w-full border border-white/10 bg-[#100f0d] px-3 py-3 text-xs text-white"><option value="NGN">NGN — Nigerian naira</option><option value="USD">USD — US dollar</option><option value="MYR">MYR — Malaysian ringgit</option></select></label>
          <Field label="TIME ZONE" value={settings.timezone} onChange={v=>update("timezone",v)} placeholder="Africa/Lagos"/>
        </div>
      </section>
      <section className="border border-white/[.09] bg-[#151310] p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3"><Globe size={17} className="text-[#c8a66a]"/><div><p className="text-xs font-semibold">Website features</p><p className="mt-1 text-[10px] text-white/35">Switch guest-facing features on or off.</p></div></div>
        <div className="divide-y divide-white/[.07]">{toggles.map(item=><div key={item.key} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"><div><p className="text-xs font-semibold text-white/80">{item.title}</p><p className="mt-1 text-[10px] text-white/35">{item.description}</p></div><button type="button" role="switch" aria-checked={Boolean(settings[item.key])} onClick={()=>update(item.key,!settings[item.key])} className={`relative h-6 w-11 shrink-0 rounded-full transition ${settings[item.key] ? "bg-[#c8a66a]" : "bg-white/15"}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-[#151310] transition ${settings[item.key] ? "left-6" : "left-1"}`}/></button></div>)}</div>
      </section>
    </>}
  </section>;
}
