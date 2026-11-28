import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const PUBLISHABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const SECRET = process.env.SUPABASE_SECRET_KEY!;
export const DB_URL =
  process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

if (!SUPABASE_URL?.includes("127.0.0.1") && !SUPABASE_URL?.includes("localhost")) {
  throw new Error("DB tests must run against the LOCAL Supabase stack only.");
}

export type Client = SupabaseClient<Database>;

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
export const admin = (): Client => createClient<Database>(SUPABASE_URL, SECRET, noSession);
export const anon = (): Client => createClient<Database>(SUPABASE_URL, PUBLISHABLE, noSession);

export interface TestUser {
  id: string;
  email: string;
  client: Client;
}

/** Creates a confirmed user on an allowlisted test domain and signs them in. */
export async function createTestUser(label: string): Promise<TestUser> {
  const email = `${label}-${randomUUID().slice(0, 8)}@nutri.test`;
  const password = `Pw-${randomUUID()}1a`;
  const { data, error } = await admin().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw error ?? new Error("createUser failed");
  const client = anon();
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, email, client };
}

export async function deleteTestUser(u: TestUser | undefined) {
  if (u) await admin().auth.admin.deleteUser(u.id);
}
