"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { menuItems as sourceMenuItems } from "@/data/menu";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { Plus, Pencil, Trash2, X, Save, Search, RefreshCw, Eye, EyeOff, Upload } from "lucide-react";

type Category = { id: string; name: string; sort_order: number; is_active: boolean };
type Item = { id: string; category_id: string | null; name: string; description: string | null; price_kobo: number; image_url: string | null; is_available: boolean; is_featured: boolean; sort_order: number; category?: { name: string } | null };
type Draft = { id?: string; name: string; category_id: string; description: string; price: string; image_url: string; is_available: boolean; is_featured: boolean };
const blank: Draft = { name: "", category_id: "", description: "", price: "", image_url: "", is_available: true, is_featured: false };
const money = (kobo: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(kobo / 100);

export default function AdminMenuManager() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [kind, setKind] = useState<"Food" | "Drinks">("Food");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [canEdit, setCanEdit] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase is not configured. Check the Vercel environment variables."); return; }
    setBusy(true); setError("");
    let stage = "checking admin session";
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) {
        // Public catalogue preview: allow viewing without staff login, but never
        // attempt writes or seed operations using the anonymous browser key.
        const staticCategories = Array.from(new Set(sourceMenuItems.map(x => x.category))).map((name, i) => ({ id: `static-${i}`, name, sort_order: i, is_active: true }));
        const staticItems = sourceMenuItems.map((x, i) => ({
          id: `static-${x.id}`, category_id: staticCategories.find(cat => cat.name === x.category)?.id || null,
          name: x.name, description: x.description, price_kobo: Math.round(x.price * 100),
          image_url: x.image || null, is_available: true, is_featured: false, sort_order: i,
          category: { name: x.category }
        })) as Item[];
        setCategories(staticCategories);
        setItems(staticItems);
        setCanEdit(false);
        setMessage("Viewing the original menu catalogue. Staff sign-in is required to save changes.");
        return;
      }
      stage = "checking staff permissions";
      const { data: staff, error: staffError } = await supabase.from("admin_users").select("is_active,role,permissions").eq("user_id", sessionData.session.user.id).maybeSingle();
      if (staffError) throw staffError;
      if (!staff?.is_active) throw new Error("This signed-in account is not an active admin_users record. Ask the Super Admin to activate staff access.");
      setCanEdit(staff.role === "super_admin" || staff.permissions?.menu?.edit === true);
      stage = "loading menu categories";
      const { data: cats, error: catError } = await supabase.from("menu_categories").select("id,name,sort_order,is_active").order("sort_order");
      if (catError) throw catError;
      let categoryRows = (cats || []) as Category[];
      stage = "creating missing menu categories";
      const existingCategoryNames = new Set(categoryRows.map(c => c.name.trim().toLowerCase()));
      const missingCategoryNames = Array.from(new Set(sourceMenuItems.map(x => x.category))).filter(name => !existingCategoryNames.has(name.trim().toLowerCase()));
      if (missingCategoryNames.length) {
        const { data: inserted, error: insertError } = await supabase.from("menu_categories").insert(missingCategoryNames.map((name, i) => ({ name, sort_order: categoryRows.length + i, is_active: true }))).select("id,name,sort_order,is_active");
        if (insertError) throw insertError;
        categoryRows = [...categoryRows, ...((inserted || []) as Category[])];
      }
      // Read menu rows without an embedded PostgREST relationship. This avoids
      // relying on the schema cache to resolve menu_items -> menu_categories.
      stage = "checking existing menu items";
      const { data: existingItems, error: existingError } = await supabase.from("menu_items").select("name,category_id");
      if (existingError) throw existingError;
      const categoryNameById = new Map(categoryRows.map(c => [c.id, c.name.trim().toLowerCase()]));
      const existingKeys = new Set((existingItems || []).map((item: any) => `${String(item.name || "").trim().toLowerCase()}::${categoryNameById.get(item.category_id) || ""}`));
      const lookup = new Map(categoryRows.map(c => [c.name.trim().toLowerCase(), c.id]));
      const missingItems = sourceMenuItems.filter(x => !existingKeys.has(`${x.name.trim().toLowerCase()}::${x.category.trim().toLowerCase()}`));
      if (missingItems.length) {
        stage = "adding missing menu items";
        const { error: seedError } = await supabase.from("menu_items").insert(missingItems.map((x, i) => ({ category_id: lookup.get(x.category.trim().toLowerCase()) || null, name: x.name, description: x.description, price_kobo: Math.round(x.price * 100), image_url: x.image || null, is_available: true, is_featured: false, sort_order: (existingItems || []).length + i })));
        if (seedError) throw seedError;
        setMessage(`Added ${missingItems.length} missing items from the original menu to the editable catalogue.`);
      }
      stage = "loading menu catalogue";
      const { data, error: itemError } = await supabase.from("menu_items").select("id,category_id,name,description,price_kobo,image_url,is_available,is_featured,sort_order").order("sort_order");
      if (itemError) throw itemError;
      const hydratedItems = (data || []).map((item: any) => ({ ...item, category: { name: categoryRows.find(c => c.id === item.category_id)?.name || "Uncategorised" } })) as Item[];
      setCategories(categoryRows);
      setItems(hydratedItems);
    } catch (e) {
      setCanEdit(false);
      const detail = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e);
      const code = e && typeof e === "object" && "code" in e ? ` [${String((e as { code: unknown }).code)}]` : "";
      setError(`Menu loading failed while ${stage}: ${detail || "Unknown error"}${code}`);
    }
    finally { setBusy(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const foodNames = ["Breakfast","Platters","Seafood Boil","Pizza","Rice Dishes","Sauce","Pasta","Pepper Soup","Soup","Grilled","Pepper Meat","Shawarma","Extras","Main Course"];
  const visibleCategories = useMemo(() => categories.filter(c => kind === "Food" ? foodNames.includes(c.name) : !foodNames.includes(c.name)), [categories, kind]);
  const filtered = items.filter(item => visibleCategories.some(c => c.id === item.category_id) && (categoryFilter === "All" || item.category_id === categoryFilter) && (item.name.toLowerCase().includes(query.toLowerCase()) || (item.description || "").toLowerCase().includes(query.toLowerCase())));

  async function uploadImage(file: File) {
    if (!supabase || !draft) return;
    if (!file.type.startsWith("image/")) { setError("Please choose an image file."); return; }
    if (file.size > 8 * 1024 * 1024) { setError("Image must be 8 MB or smaller."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const safeName = file.name.toLowerCase().replace(/[^a-z0-9.-]+/g, "-");
      const path = `menu/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("menu-images").upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("menu-images").getPublicUrl(path);
      setDraft(current => current ? { ...current, image_url: data.publicUrl } : current);
      setMessage("Image uploaded. Save the menu item to apply it.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Image upload failed. Check the menu-images storage bucket and permissions.");
    } finally { setBusy(false); }
  }

  async function save() {
    if (!supabase || !draft) return;
    const price = Number(draft.price);
    if (!draft.name.trim() || !draft.category_id || !Number.isFinite(price) || price < 0) { setError("Enter a name, category and valid price."); return; }
    setBusy(true); setError(""); setMessage("");
    const payload = { name: draft.name.trim(), category_id: draft.category_id, description: draft.description.trim(), price_kobo: Math.round(price * 100), image_url: draft.image_url.trim() || null, is_available: draft.is_available, is_featured: draft.is_featured };
    try {
      const result = draft.id ? await supabase.from("menu_items").update(payload).eq("id", draft.id) : await supabase.from("menu_items").insert({ ...payload, sort_order: items.length });
      if (result.error) throw result.error;
      setDraft(null); setMessage(draft.id ? "Menu item updated." : "Menu item added."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save this menu item."); }
    finally { setBusy(false); }
  }

  async function remove(item: Item) {
    if (!supabase || !window.confirm(`Delete “${item.name}” from the menu? This cannot be undone.`)) return;
    setBusy(true); setError(""); setMessage("");
    const { error: deleteError } = await supabase.from("menu_items").delete().eq("id", item.id);
    if (deleteError) setError(deleteError.message); else { setMessage(`${item.name} deleted.`); await load(); }
    setBusy(false);
  }

  async function toggleAvailability(item: Item) {
    if (!supabase) return;
    const { error: updateError } = await supabase.from("menu_items").update({ is_available: !item.is_available }).eq("id", item.id);
    if (updateError) setError(updateError.message); else await load();
  }

  return <section className="mt-8 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-4 border border-white/[.09] bg-[#151310] p-5">
      <div><p className="text-xs font-semibold">UP’S live menu catalogue</p><p className="mt-1 text-[10px] text-white/40">{items.length} database menu entries · Prices in Nigerian naira</p></div>
      <div className="flex gap-2"><button onClick={()=>setKind("Food")} className={`px-5 py-2 text-[10px] font-bold tracking-widest ${kind==="Food"?"bg-[#c8a66a] text-[#17130e]":"text-white/50"}`}>FOOD</button><button onClick={()=>setKind("Drinks")} className={`px-5 py-2 text-[10px] font-bold tracking-widest ${kind==="Drinks"?"bg-[#c8a66a] text-[#17130e]":"text-white/50"}`}>DRINKS</button></div>
    </div>
    <div className="border border-white/[.09] bg-[#151310] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs font-semibold">{kind} categories</p><div className="flex flex-wrap gap-2"><label className="flex items-center gap-2 border border-white/10 px-3 py-2"><Search size={13}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search menu..." className="w-36 bg-transparent text-[10px] outline-none"/></label><button onClick={()=>void load()} className="border border-white/10 px-3 py-2 text-[10px]"><RefreshCw size={13}/></button><button onClick={()=>{if(canEdit){setDraft({...blank,category_id:visibleCategories[0]?.id||""});setError("");}}} disabled={!canEdit} title={!canEdit?"Staff sign-in required to edit the menu":undefined} className="flex items-center gap-2 bg-[#c8a66a] px-3 py-2 text-[9px] font-bold tracking-widest text-[#15110b] disabled:cursor-not-allowed disabled:opacity-40"><Plus size={13}/> ADD ITEM</button></div></div>
      <div className="mt-4 flex flex-wrap gap-2"><button onClick={()=>setCategoryFilter("All")} className={`border px-3 py-2 text-[10px] ${categoryFilter==="All"?"border-[#c8a66a] text-[#e3c68f]":"border-white/10 text-white/50"}`}>All ({items.filter(x=>visibleCategories.some(c=>c.id===x.category_id)).length})</button>{visibleCategories.map(c=><button key={c.id} onClick={()=>setCategoryFilter(c.id)} className={`border px-3 py-2 text-[10px] ${categoryFilter===c.id?"border-[#c8a66a] text-[#e3c68f]":"border-white/10 text-white/50"}`}>{c.name}</button>)}</div>
    </div>
    {message&&<p role="status" className="border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-300">{message}</p>}
    {error&&<p role="alert" className="border border-red-500/30 bg-red-500/5 p-3 text-xs text-red-300">{error}</p>}
    {draft&&<div className="border border-[#c8a66a]/40 bg-[#151310] p-5"><div className="mb-4 flex items-center justify-between"><h3 className="font-serif text-xl">{draft.id?"Edit menu item":"Add menu item"}</h3><button onClick={()=>setDraft(null)} aria-label="Close"><X size={18}/></button></div><div className="grid gap-4 sm:grid-cols-2">
      <label className="text-[10px] text-white/55">ITEM NAME<input value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} className="mt-2 w-full border border-white/15 bg-black/30 p-3 text-sm text-white"/></label>
      <label className="text-[10px] text-white/55">CATEGORY<select value={draft.category_id} onChange={e=>setDraft({...draft,category_id:e.target.value})} className="mt-2 w-full border border-white/15 bg-[#11100e] p-3 text-sm text-white">{visibleCategories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="text-[10px] text-white/55">PRICE (₦)<input type="number" min="0" step="1" value={draft.price} onChange={e=>setDraft({...draft,price:e.target.value})} className="mt-2 w-full border border-white/15 bg-black/30 p-3 text-sm text-white"/></label>
      <div className="text-[10px] text-white/55">MENU PHOTO
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 border border-[#c8a66a]/50 bg-[#c8a66a]/10 px-4 py-3 text-xs font-semibold text-[#e4c58e] hover:bg-[#c8a66a]/20">
            <Upload size={15}/> {busy ? "UPLOADING…" : "UPLOAD PHOTO"}
            <input type="file" accept="image/*" disabled={busy} onChange={e=>{const file=e.target.files?.[0]; if(file) void uploadImage(file); e.currentTarget.value="";}} className="sr-only"/>
          </label>
          <span className="text-[10px] text-white/35">JPG, PNG, WEBP · Max 8 MB</span>
        </div>
        <label className="mt-3 block">Or paste an image URL
          <input value={draft.image_url} onChange={e=>setDraft({...draft,image_url:e.target.value})} placeholder="https://..." className="mt-2 w-full border border-white/15 bg-black/30 p-3 text-sm text-white"/>
        </label>
        {draft.image_url && <div className="mt-3 flex items-center gap-3"><img src={draft.image_url} alt="Menu photo preview" className="h-20 w-20 rounded border border-white/15 object-cover"/><span className="text-[10px] text-white/40">Photo preview</span><button type="button" onClick={()=>setDraft({...draft,image_url:""})} className="border border-white/15 px-2 py-1 text-[10px]">REMOVE</button></div>}
      </div>
      <label className="text-[10px] text-white/55 sm:col-span-2">DESCRIPTION<textarea value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})} rows={3} className="mt-2 w-full border border-white/15 bg-black/30 p-3 text-sm text-white"/></label>
      <label className="flex items-center gap-2 text-xs text-white/60"><input type="checkbox" checked={draft.is_available} onChange={e=>setDraft({...draft,is_available:e.target.checked})}/> Available on website</label>
      <label className="flex items-center gap-2 text-xs text-white/60"><input type="checkbox" checked={draft.is_featured} onChange={e=>setDraft({...draft,is_featured:e.target.checked})}/> Featured item</label>
    </div><div className="mt-5 flex justify-end gap-2"><button onClick={()=>setDraft(null)} className="border border-white/15 px-4 py-2 text-xs">Cancel</button><button disabled={busy} onClick={()=>void save()} className="flex items-center gap-2 bg-[#c8a66a] px-4 py-2 text-xs font-bold text-black disabled:opacity-50"><Save size={14}/> {busy?"SAVING…":"SAVE ITEM"}</button></div></div>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filtered.map(item=><article key={item.id} className="flex gap-4 border border-white/[.09] bg-[#151310] p-3"><div className="h-24 w-24 shrink-0 overflow-hidden bg-white/5">{item.image_url?<img src={item.image_url} alt={item.name} className="h-full w-full object-cover"/>:<div className="flex h-full items-center justify-center text-white/25">No image</div>}</div><div className="min-w-0 flex-1"><p className="text-[9px] tracking-widest text-[#c8a66a]">{item.category?.name||"Uncategorised"}</p><h3 className="mt-1 text-sm font-semibold">{item.name}</h3><p className="mt-1 line-clamp-2 text-[10px] text-white/40">{item.description}</p><strong className="mt-2 block text-xs text-[#e4c58e]">{money(item.price_kobo)}</strong><div className="mt-3 flex flex-wrap gap-2">{canEdit&&<><button onClick={()=>setDraft({id:item.id,name:item.name,category_id:item.category_id||"",description:item.description||"",price:String(item.price_kobo/100),image_url:item.image_url||"",is_available:item.is_available,is_featured:item.is_featured})} className="flex items-center gap-1 border border-white/15 px-2 py-1 text-[9px]"><Pencil size={11}/> EDIT</button><button onClick={()=>void toggleAvailability(item)} className="flex items-center gap-1 border border-white/15 px-2 py-1 text-[9px]">{item.is_available?<Eye size={11}/>:<EyeOff size={11}/>} {item.is_available?"AVAILABLE":"HIDDEN"}</button><button onClick={()=>void remove(item)} className="flex items-center gap-1 border border-red-500/25 px-2 py-1 text-[9px] text-red-300"><Trash2 size={11}/> DELETE</button></>}</div></div></article>)}</div>
    {!busy&&filtered.length===0&&<div className="border border-white/[.09] bg-[#151310] py-14 text-center text-xs text-white/40">No menu items found. Use Add Item to create one.</div>}
    <p className="text-[10px] leading-5 text-white/30">Edits are saved to Supabase. The public menu must also be switched to read from these database records before changes appear on the customer website.</p>
  </section>;
}
