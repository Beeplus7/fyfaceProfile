import { supabase } from '../supabase';
import { loadOnboardingMemory } from '../uprm/db';
import type { OnboardingMemory } from '../uprm/schema';
import { inferProdRole, type ProdRole, type ProdSession } from './session';

export type AuthResult =
  | { ok: true; session: ProdSession; memory: OnboardingMemory | null; complete: boolean }
  | { ok: false; error: string };

async function lookupMica(code: string, role: ProdRole): Promise<OnboardingMemory | null> {
  const memRole = role === 'admin' ? 'contributor' : role;
  return loadOnboardingMemory(code, memRole);
}

export async function loginWithCode(code: string, role: ProdRole): Promise<AuthResult> {
  const trimmed = code.trim();
  if (!trimmed) return { ok: false, error: 'Enter your MF-XXXX or BUY-XXXX code.' };
  try {
    const actual = inferProdRole(trimmed, role);
    const memory = await lookupMica(trimmed, actual);
    return {
      ok: true,
      session: { role: actual, code: trimmed, displayName: memory?.displayName || '' },
      memory,
      complete: Boolean(memory?.complete),
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not reach Postgres REST.' };
  }
}

export async function loginWithPassword(email: string, password: string, role: ProdRole): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: 'Postgres REST is not configured.' };
  const { data, error } = await supabase.rpc('mf_login', { p_email: email.trim().toLowerCase(), p_password: password });
  if (error) {
    if (/does not exist|404|42883/i.test(error.message)) {
      return { ok: false, error: 'Password login is not applied on this VPS yet. Use your MF-XXXX / BUY-XXXX code, or resume onboarding.' };
    }
    return { ok: false, error: error.message };
  }
  const row = data as { code?: string; role?: string; display_name?: string } | null;
  const code = row?.code || '';
  if (!code) return { ok: false, error: 'No production code on this account. Start onboarding.' };
  const actual = inferProdRole(code, (row?.role as ProdRole) || role);
  const memory = await lookupMica(code, actual).catch(() => null);
  return {
    ok: true,
    session: { role: actual, code, displayName: memory?.displayName || row?.display_name || '' },
    memory,
    complete: Boolean(memory?.complete),
  };
}

export async function signupAccount(email: string, password: string, role: ProdRole): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: 'Postgres REST is not configured.' };
  if (!email.trim() || password.length < 8) return { ok: false, error: 'Email and a password of at least 8 characters are required.' };
  const { data, error } = await supabase.rpc('mf_signup', {
    p_email: email.trim().toLowerCase(),
    p_password: password,
    p_role: role === 'admin' ? 'contributor' : role,
  });
  if (error) {
    if (/does not exist|404|42883/i.test(error.message)) {
      return { ok: false, error: 'Sign-up is onboarding. Continue without a password table — start the companion now.' };
    }
    return { ok: false, error: error.message };
  }
  const row = data as { code?: string } | null;
  return {
    ok: true,
    session: { role, code: row?.code || '', displayName: '' },
    memory: null,
    complete: false,
  };
}

export async function requestPasswordReset(email: string): Promise<{ ok: boolean; error?: string }> {
  if (!email.trim()) return { ok: false, error: 'Enter the email on your account.' };
  if (!supabase) return { ok: false, error: 'Postgres REST is not configured.' };
  const { error } = await supabase.rpc('mf_request_reset', { p_email: email.trim().toLowerCase() });
  if (error) {
    if (/does not exist|404|42883/i.test(error.message)) {
      return { ok: false, error: 'Password reset RPC is not on this VPS yet. Use onboarding resume with your code.' };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export type AccountProfile = { linked: boolean; email: string | null; role?: string };

export async function fetchAccountByCode(code: string): Promise<AccountProfile> {
  if (!supabase) return { linked: false, email: null };
  const { data, error } = await supabase.rpc('mf_account_by_code', { p_code: code.trim() });
  if (error) {
    if (/does not exist|404|42883/i.test(error.message)) {
      return { linked: false, email: null };
    }
    throw new Error(error.message);
  }
  const row = data as { linked?: boolean; email?: string | null; role?: string } | null;
  return { linked: Boolean(row?.linked), email: row?.email || null, role: row?.role };
}

export async function registerAccountCredentials(
  code: string,
  role: ProdRole,
  email: string,
  password: string,
): Promise<{ ok: boolean; error?: string; email?: string }> {
  if (!supabase) return { ok: false, error: 'Postgres REST is not configured.' };
  const r = role === 'buyer' ? 'buyer' : 'contributor';
  const { data, error } = await supabase.rpc('mf_register_credentials', {
    p_code: code.trim(),
    p_role: r,
    p_email: email.trim().toLowerCase(),
    p_password: password,
  });
  if (error) return { ok: false, error: friendlyRpc(error.message) };
  const row = data as { email?: string } | null;
  return { ok: true, email: row?.email };
}

export async function updateAccountEmail(
  code: string,
  currentPassword: string,
  newEmail: string,
): Promise<{ ok: boolean; error?: string; email?: string }> {
  if (!supabase) return { ok: false, error: 'Postgres REST is not configured.' };
  const { data, error } = await supabase.rpc('mf_update_account_email', {
    p_code: code.trim(),
    p_current_password: currentPassword,
    p_new_email: newEmail.trim().toLowerCase(),
  });
  if (error) return { ok: false, error: friendlyRpc(error.message) };
  const row = data as { email?: string } | null;
  return { ok: true, email: row?.email };
}

export async function changeAccountPassword(
  code: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Postgres REST is not configured.' };
  if (newPassword.length < 8) return { ok: false, error: 'New password must be at least 8 characters.' };
  const { error } = await supabase.rpc('mf_change_password', {
    p_code: code.trim(),
    p_current_password: currentPassword,
    p_new_password: newPassword,
  });
  if (error) return { ok: false, error: friendlyRpc(error.message) };
  return { ok: true };
}

function friendlyRpc(msg: string): string {
  if (/does not exist|404|42883/i.test(msg)) {
    return 'Email login is not on this VPS yet. Ask admin to apply mf-users.sql migrations.';
  }
  return msg.replace(/^ERROR:\s*/i, '').trim();
}

export async function completePasswordReset(token: string, password: string): Promise<{ ok: boolean; error?: string }> {
  if (!token.trim()) return { ok: false, error: 'Missing reset token.' };
  if (password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' };
  if (!supabase) return { ok: false, error: 'Postgres REST is not configured.' };
  const { error } = await supabase.rpc('mf_complete_reset', { p_token: token.trim(), p_password: password });
  if (error) {
    if (/does not exist|404|42883/i.test(error.message)) {
      return { ok: false, error: 'Password reset RPC is not on this VPS yet. Use onboarding resume with your code.' };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
