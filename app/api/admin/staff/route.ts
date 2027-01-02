import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const sections = ["orders","menu","reservations","events","customers","gallery","loyalty","reports","settings"] as const;
type Section = typeof sections[number];
type Permissions = Partial<Record<Section,{view:boolean;edit:boolean}>>;

function cleanPermissions(value: unknown): Permissions {
  const input = value && typeof value === "object" ? value as Record<string,unknown> : {};
  const output: Permissions = {};
  for (const section of sections) {
    const item = input[section];
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string,unknown>;
    output[section] = { view: row.view === true || row.edit === true, edit: row.edit === true };
  }
  return output;
}
function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Server admin access is not configured. Add SUPABASE_SERVICE_ROLE_KEY in Vercel.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
async function requireSuperAdmin(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("Please sign in again.");
  const db = adminClient();
  const { data: { user }, error } = await db.auth.getUser(token);
  if (error || !user) throw new Error("Your session is invalid. Please sign in again.");
  // Verify the caller's own profile with their authenticated JWT. This follows
  // the same own-row RLS path used by the admin dashboard, rather than relying
  // on service-role table grants for the authorization check.
  const userDb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: "Bearer " + token } }, auth: { autoRefreshToken: false, persistSession: false } }
  );
  const { data: admin, error: adminError } = await userDb.from("admin_users").select("role,is_active").eq("user_id", user.id).maybeSingle();
  if (adminError) throw new Error("Could not verify your admin profile with your signed-in session: " + adminError.message);
  if (!admin) throw new Error("Your signed-in account has no matching admin_users profile.");
  if (admin.role !== "super_admin") throw new Error("Your admin profile role is \"" + String(admin.role) + "\"; staff management requires \"super_admin\".");
  if (!admin.is_active) throw new Error("Your Super Admin profile is currently inactive.");
  return { db, user };
}
export async function GET(request: NextRequest) {
  try {
    const { db } = await requireSuperAdmin(request);
    const { data, error } = await db.from("admin_users").select("user_id,username,role,is_active,permissions,created_at").order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json({ staff: data ?? [] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to load staff." }, { status: 401 });
  }
}
export async function POST(request: NextRequest) {
  try {
    const { db, user } = await requireSuperAdmin(request);
    const body = await request.json();
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!/^[a-z0-9_]{3,24}$/.test(username)) return NextResponse.json({ error: "Username must be 3–24 characters using letters, numbers or underscores." }, { status: 400 });
    if (password.length < 8) return NextResponse.json({ error: "Password must contain at least 8 characters." }, { status: 400 });
    const email = username + "@members.upsfinedining.com";
    const permissions = cleanPermissions(body.permissions);
    const { data: created, error: createError } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { username, account_type: "staff" } });
    if (createError) throw createError;
    const { error: insertError } = await db.from("admin_users").insert({ user_id: created.user.id, username, role: "staff", is_active: true, permissions, created_by: user.id });
    if (insertError) { await db.auth.admin.deleteUser(created.user.id); throw insertError; }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to create staff account." }, { status: 400 });
  }
}
export async function PATCH(request: NextRequest) {
  try {
    const { db } = await requireSuperAdmin(request);
    const body = await request.json();
    const userId = String(body.userId ?? "");
    if (!userId) return NextResponse.json({ error: "Missing staff account." }, { status: 400 });
    const { data: target, error: targetError } = await db.from("admin_users").select("role").eq("user_id", userId).maybeSingle();
    if (targetError) throw targetError;
    if (!target || target.role !== "staff") return NextResponse.json({ error: "Only staff accounts can be changed here." }, { status: 403 });
    const updates: Record<string,unknown> = {};
    if (typeof body.is_active === "boolean") updates.is_active = body.is_active;
    if (body.permissions !== undefined) updates.permissions = cleanPermissions(body.permissions);
    if (Object.keys(updates).length) {
      const { error } = await db.from("admin_users").update(updates).eq("user_id", userId);
      if (error) throw error;
    }
    if (body.password !== undefined) {
      const password = String(body.password);
      if (password.length < 8) return NextResponse.json({ error: "New password must contain at least 8 characters." }, { status: 400 });
      const { error } = await db.auth.admin.updateUserById(userId, { password });
      if (error) throw error;
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to update staff account." }, { status: 400 });
  }
}
