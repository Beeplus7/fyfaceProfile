import { createClient } from '@supabase/supabase-js';

const viteEnv = ((import.meta as { env?: Record<string, string | undefined> }).env) ?? {};
const nodeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const url = viteEnv.VITE_SUPABASE_URL || nodeEnv.VITE_SUPABASE_URL;
const anon = viteEnv.VITE_SUPABASE_ANON_KEY || nodeEnv.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anon);

export const supabase =
  url && anon
    ? createClient(url, anon, {
        auth: {
          persistSession: true,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      })
    : null;
