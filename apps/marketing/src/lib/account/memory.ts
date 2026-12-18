/** Map MICA onboarding Memory ↔ account layers. Never stores a bank password or full IBAN. */

import type { ContributorMemory } from '../mica/types';
import type { BuyerMemory } from '../mica-b/types';
import type { OnboardingMemory, OnboardingPayout, OnboardingSettings } from '../uprm/schema';
import {
  loadBank,
  loadProfileOverlay,
  loadSettings,
  normalizeCurrency,
  normalizeMethod,
  normalizeUiLang,
  parseAccountJson,
  saveBank,
  saveProfileOverlay,
  saveSettings,
  type AccountDraft,
  type BankDetails,
  type BankMethod,
  type SystemSettings,
} from './store';

function last4Of(raw?: string): string {
  return (raw || '').replace(/\D/g, '').slice(-4);
}

function methodLabel(method: BankMethod): string {
  if (method === 'StripeConnect') return 'Stripe Connect';
  if (method === 'BankTransfer') return 'Bank transfer';
  return 'MCL Wallet';
}

export function defaultSettings(partial?: Partial<SystemSettings>): SystemSettings {
  return {
    language: 'en',
    notifyEmail: true,
    notifySms: false,
    compactNav: false,
    ...partial,
    hideBuyer: true,
  };
}

export function seedAccountFromContributor(code: string, mem: ContributorMemory) {
  if (!code) return;
  const pay = mem.payment || {};
  const method = normalizeMethod(pay.method);
  saveProfileOverlay({
    contributorCode: code,
    displayName: mem.identity.displayName || mem.identity.firstName || '',
    city: mem.identity.city || '',
    language: mem.identity.language || '',
    updatedAt: mem.updatedAt || new Date().toISOString(),
  });
  saveBank({
    contributorCode: code,
    beneficiary: pay.beneficiary || [mem.identity.firstName, mem.identity.surname].filter(Boolean).join(' '),
    country: pay.country || mem.identity.country || '',
    currency: normalizeCurrency(pay.currency),
    method,
    bankName: pay.bankName || '',
    last4: last4Of(pay.last4),
    status: pay.status || 'not_started',
    updatedAt: mem.updatedAt || new Date().toISOString(),
  });
  saveSettings(
    defaultSettings({
      language: pay.uiLanguage || normalizeUiLang(mem.identity.language),
      notifyEmail: pay.notifyEmail ?? true,
      notifySms: pay.notifySms ?? false,
      compactNav: pay.compactNav ?? false,
    }),
  );
}

export function seedAccountFromBuyer(code: string, mem: BuyerMemory) {
  if (!code) return;
  const pay = mem.commercial || {};
  saveProfileOverlay({
    contributorCode: code,
    displayName: mem.company.contactName || mem.company.legalName || 'Buyer',
    city: mem.company.country || '',
    language: mem.company.language || '',
    updatedAt: mem.updatedAt || new Date().toISOString(),
  });
  saveBank({
    contributorCode: code,
    beneficiary: mem.company.spendApprover || mem.company.contactName || mem.company.legalName || 'Buyer',
    country: mem.company.country || '',
    currency: normalizeCurrency(pay.currency),
    method: normalizeMethod(pay.method),
    bankName: pay.bankName || '',
    last4: last4Of(pay.last4),
    status: pay.status || 'not_started',
    updatedAt: mem.updatedAt || new Date().toISOString(),
  });
  saveSettings(
    defaultSettings({
      language: pay.uiLanguage || normalizeUiLang(mem.company.language),
      notifyEmail: pay.notifyEmail ?? true,
      notifySms: pay.notifySms ?? false,
      compactNav: pay.compactNav ?? false,
    }),
  );
}

export function seedAccountFromOnboarding(code: string, mem: OnboardingMemory) {
  if (!code) return;
  const existing = loadProfileOverlay(code);
  saveProfileOverlay({
    contributorCode: code,
    displayName: mem.displayName || existing?.displayName || '',
    city: mem.city || existing?.city || '',
    language: mem.languages[0] || existing?.language || '',
    updatedAt: new Date().toISOString(),
  });
  if (mem.payout) {
    const prior = loadBank(code);
    saveBank({
      contributorCode: code,
      beneficiary: mem.payout.beneficiary || prior?.beneficiary || mem.displayName,
      country: mem.country || prior?.country || '',
      currency: normalizeCurrency(mem.payout.currency),
      method: normalizeMethod(mem.payout.method),
      bankName: mem.payout.bankName || prior?.bankName || '',
      last4: last4Of(mem.payout.last4),
      status: (mem.payout.status as BankDetails['status']) || prior?.status || 'not_started',
      updatedAt: new Date().toISOString(),
    });
  }
  if (mem.settings) {
    saveSettings(
      defaultSettings({
        language: normalizeUiLang(mem.settings.language),
        notifyEmail: mem.settings.notifyEmail,
        notifySms: mem.settings.notifySms,
        compactNav: mem.settings.compactNav,
      }),
    );
  }
}

export function applyAccountJsonToContributor(raw: string, n: ContributorMemory): ContributorMemory {
  const parsed = parseAccountJson(raw);
  if (!parsed) {
    n.payment.beneficiary = n.identity.firstName ? `${n.identity.firstName} ${n.identity.surname || ''}`.trim() : 'Contributor';
    n.payment.country = n.identity.country || '';
    n.payment.currency = /naira|nigeria|ngn/i.test(raw) ? 'NGN' : /gbp|pound/i.test(raw) ? 'GBP' : 'MFC';
    n.payment.method = 'Stripe Connect';
    n.payment.providerRef = n.payment.providerRef || `acct_${n.code}`;
    n.payment.termsAccepted = true;
    n.payment.status = 'connected';
    n.payment.hideBuyer = true;
    seedAccountFromContributor(n.code, n);
    return n;
  }
  if (parsed.displayName) n.identity.displayName = parsed.displayName.trim();
  if (parsed.city) n.identity.city = parsed.city.trim();
  if (parsed.language) n.identity.language = parsed.language.trim();
  const method = normalizeMethod(parsed.method);
  const last4 = last4Of(parsed.last4);
  n.payment.beneficiary = (parsed.beneficiary || n.identity.displayName || [n.identity.firstName, n.identity.surname].filter(Boolean).join(' ') || 'Contributor').trim();
  n.payment.country = (parsed.country || n.identity.country || '').trim();
  n.payment.currency = normalizeCurrency(parsed.currency);
  n.payment.method = methodLabel(method);
  n.payment.bankName = (parsed.bankName || '').trim();
  n.payment.last4 = last4;
  n.payment.providerRef = n.payment.providerRef || `acct_${n.code}`;
  n.payment.termsAccepted = true;
  n.payment.notifyEmail = parsed.notifyEmail ?? true;
  n.payment.notifySms = parsed.notifySms ?? false;
  n.payment.hideBuyer = true;
  n.payment.compactNav = parsed.compactNav ?? false;
  n.payment.uiLanguage = normalizeUiLang(parsed.uiLanguage || parsed.language);
  n.payment.status = last4.length >= 4 || method === 'MCLWallet' ? 'connected' : 'needs_info';
  seedAccountFromContributor(n.code, n);
  return n;
}

export function applyAccountJsonToBuyer(raw: string, n: BuyerMemory): BuyerMemory {
  const parsed = parseAccountJson(raw);
  if (!parsed) {
    n.commercial.method = raw || n.commercial.method || 'Invoice';
    n.commercial.invoiceApprover = n.company.spendApprover;
    n.commercial.status = 'connected';
    n.commercial.hideBuyer = true;
    seedAccountFromBuyer(n.code, n);
    return n;
  }
  if (parsed.displayName) n.company.contactName = parsed.displayName.trim();
  if (parsed.city) n.company.country = parsed.city.trim() || n.company.country;
  if (parsed.language) n.company.language = parsed.language.trim();
  if (parsed.country) n.company.country = parsed.country.trim();
  const method = normalizeMethod(parsed.method);
  n.commercial.method = methodLabel(method);
  n.commercial.invoiceApprover = parsed.beneficiary || n.company.spendApprover || n.company.contactName;
  n.commercial.currency = normalizeCurrency(parsed.currency);
  n.commercial.bankName = (parsed.bankName || '').trim();
  n.commercial.last4 = last4Of(parsed.last4);
  n.commercial.notifyEmail = parsed.notifyEmail ?? true;
  n.commercial.notifySms = parsed.notifySms ?? false;
  n.commercial.hideBuyer = true;
  n.commercial.compactNav = parsed.compactNav ?? false;
  n.commercial.uiLanguage = normalizeUiLang(parsed.uiLanguage || parsed.language);
  n.commercial.status = n.commercial.last4?.length === 4 || method === 'StripeConnect' || method === 'MCLWallet' ? 'connected' : 'needs_info';
  seedAccountFromBuyer(n.code, n);
  return n;
}

export function applyAccountEditsToContributor(
  mem: ContributorMemory,
  profile: { displayName: string; city: string; language: string },
  bank: BankDetails,
  settings: SystemSettings,
): ContributorMemory {
  const next: ContributorMemory = {
    ...mem,
    identity: {
      ...mem.identity,
      displayName: profile.displayName || mem.identity.displayName,
      city: profile.city || mem.identity.city,
      language: profile.language || mem.identity.language,
    },
    payment: {
      ...mem.payment,
      beneficiary: bank.beneficiary,
      country: bank.country,
      currency: bank.currency,
      method: methodLabel(bank.method),
      bankName: bank.bankName,
      last4: last4Of(bank.last4),
      status: bank.status,
      notifyEmail: settings.notifyEmail,
      notifySms: settings.notifySms,
      hideBuyer: true,
      compactNav: settings.compactNav,
      uiLanguage: settings.language,
      termsAccepted: true,
    },
    updatedAt: new Date().toISOString(),
  };
  seedAccountFromContributor(next.code, next);
  return next;
}

export function applyAccountEditsToBuyer(
  mem: BuyerMemory,
  profile: { displayName: string; city: string; language: string },
  bank: BankDetails,
  settings: SystemSettings,
): BuyerMemory {
  const next: BuyerMemory = {
    ...mem,
    company: {
      ...mem.company,
      contactName: profile.displayName || mem.company.contactName,
      country: bank.country || profile.city || mem.company.country,
      language: profile.language || mem.company.language,
    },
    commercial: {
      ...mem.commercial,
      method: methodLabel(bank.method),
      invoiceApprover: bank.beneficiary,
      currency: bank.currency,
      bankName: bank.bankName,
      last4: last4Of(bank.last4),
      status: bank.status,
      notifyEmail: settings.notifyEmail,
      notifySms: settings.notifySms,
      hideBuyer: true,
      compactNav: settings.compactNav,
      uiLanguage: settings.language,
    },
    updatedAt: new Date().toISOString(),
  };
  seedAccountFromBuyer(next.code, next);
  return next;
}

export function payoutFromPayment(pay: ContributorMemory['payment'] | undefined, identity?: ContributorMemory['identity']): OnboardingPayout | undefined {
  if (!pay) return undefined;
  if (!pay.method && !pay.status && !pay.last4) return undefined;
  return {
    beneficiary: pay.beneficiary || [identity?.firstName, identity?.surname].filter(Boolean).join(' ') || '',
    method: pay.method || '',
    currency: pay.currency || 'MFC',
    last4: last4Of(pay.last4),
    bankName: pay.bankName || '',
    status: pay.status || 'not_started',
  };
}

export function settingsFromPayment(pay: ContributorMemory['payment'] | undefined, language?: string): OnboardingSettings | undefined {
  if (!pay) return undefined;
  if (pay.notifyEmail == null && pay.notifySms == null && !pay.uiLanguage && pay.compactNav == null) return undefined;
  return {
    language: pay.uiLanguage || normalizeUiLang(language),
    notifyEmail: pay.notifyEmail ?? true,
    notifySms: pay.notifySms ?? false,
    hideBuyer: true,
    compactNav: pay.compactNav ?? false,
  };
}

export function resolvedAccount(code: string) {
  return {
    profile: loadProfileOverlay(code),
    bank: loadBank(code),
    settings: loadSettings(),
  };
}

export type { AccountDraft };
