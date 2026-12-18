/** Contributor account layers — local overlay on MICA memory. Never stores a bank password or full account number. */

export const BANK_KEY = 'mf-account-bank';
export const SETTINGS_KEY = 'mf-account-settings';
export const PROFILE_KEY = 'mf-account-profile';

export type BankMethod = 'StripeConnect' | 'BankTransfer' | 'MCLWallet';

export type BankDetails = {
  contributorCode: string;
  beneficiary: string;
  country: string;
  currency: 'GBP' | 'NGN' | 'MFC';
  method: BankMethod;
  bankName: string;
  last4: string;
  status: 'not_started' | 'connected' | 'needs_info';
  updatedAt: string;
};

export type SystemSettings = {
  language: 'en' | 'yo' | 'sw' | 'pcm';
  notifyEmail: boolean;
  notifySms: boolean;
  hideBuyer: boolean;
  compactNav: boolean;
};

export type ProfileOverlay = {
  contributorCode: string;
  displayName: string;
  city: string;
  language: string;
  updatedAt: string;
};

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export const ACCOUNT_EVENT = 'mf-account-updated';

function bump() {
  try {
    window.dispatchEvent(new Event(ACCOUNT_EVENT));
  } catch {
    /* ssr */
  }
}

function writeJson(key: string, value: unknown) {
  try {
    const raw = JSON.stringify(value);
    localStorage.setItem(key, raw);
    sessionStorage.setItem(key, raw);
    bump();
  } catch {
    /* private mode */
  }
}

export function loadBank(code: string): BankDetails | null {
  const all = readJson<Record<string, BankDetails>>(BANK_KEY) || {};
  return all[code] || null;
}

export function saveBank(row: BankDetails) {
  const all = readJson<Record<string, BankDetails>>(BANK_KEY) || {};
  all[row.contributorCode] = { ...row, last4: (row.last4 || '').replace(/\D/g, '').slice(-4), updatedAt: new Date().toISOString() };
  writeJson(BANK_KEY, all);
}

export function loadSettings(): SystemSettings {
  return (
    readJson<SystemSettings>(SETTINGS_KEY) || {
      language: 'en',
      notifyEmail: true,
      notifySms: false,
      hideBuyer: true,
      compactNav: false,
    }
  );
}

export function saveSettings(row: SystemSettings) {
  writeJson(SETTINGS_KEY, row);
}

export function loadProfileOverlay(code: string): ProfileOverlay | null {
  const all = readJson<Record<string, ProfileOverlay>>(PROFILE_KEY) || {};
  return all[code] || null;
}

export function saveProfileOverlay(row: ProfileOverlay) {
  const all = readJson<Record<string, ProfileOverlay>>(PROFILE_KEY) || {};
  all[row.contributorCode] = { ...row, updatedAt: new Date().toISOString() };
  writeJson(PROFILE_KEY, all);
}

export function normalizeMethod(raw?: string): BankMethod {
  const s = (raw || '').toLowerCase();
  if (s.includes('wallet') || s.includes('mcl')) return 'MCLWallet';
  if (s.includes('bank') || s.includes('transfer')) return 'BankTransfer';
  if (s.includes('stripe') || s.includes('connect') || s.includes('card') || s.includes('invoice')) return 'StripeConnect';
  return 'MCLWallet';
}

export function normalizeCurrency(raw?: string): BankDetails['currency'] {
  const s = (raw || '').toUpperCase();
  if (s.includes('NGN') || s.includes('NAIRA')) return 'NGN';
  if (s.includes('GBP') || s.includes('POUND') || s === '£') return 'GBP';
  return 'MFC';
}

export function normalizeUiLang(raw?: string): SystemSettings['language'] {
  const s = (raw || '').toLowerCase();
  if (s.startsWith('yo') || s.includes('yoruba') || s.includes('yorùbá')) return 'yo';
  if (s.startsWith('sw') || s.includes('swahili') || s.includes('kiswahili')) return 'sw';
  if (s.includes('pidgin') || s === 'pcm') return 'pcm';
  return 'en';
}

export type AccountDraft = {
  displayName?: string;
  city?: string;
  language?: string;
  beneficiary?: string;
  country?: string;
  currency?: string;
  method?: string;
  bankName?: string;
  last4?: string;
  notifyEmail?: boolean;
  notifySms?: boolean;
  compactNav?: boolean;
  uiLanguage?: string;
};

export function parseAccountJson(raw: string): AccountDraft | null {
  try {
    const o = JSON.parse(raw) as unknown;
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
    return o as AccountDraft;
  } catch {
    return null;
  }
}
