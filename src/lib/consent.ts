import { POLICY_VERSION } from '../constants/legalConfig';

export type ConsentStatus = 'unset' | 'all' | 'essential_only' | 'custom' | 'declined_core';

export interface ConsentRecord {
  status: ConsentStatus;
  essential: boolean;
  optional: boolean;
  coreTerms: boolean;
  policyVersion: string;
  updatedAt: string;
}

export const CONSENT_STORAGE_KEY = 'yq_consent';
export const OPTIONAL_STORAGE_KEYS = ['web_font_zoom', 'yq_pdf_viewer'] as const;
export const CONSENT_CHANGE_EVENT = 'yq:consent-changed';

const DEFAULT_CONSENT: ConsentRecord = {
  status: 'unset',
  essential: false,
  optional: false,
  coreTerms: false,
  policyVersion: POLICY_VERSION,
  updatedAt: '',
};

let inMemoryConsent: ConsentRecord | null = null;

function safeLocalGet(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    /* noop */
  }
  return null;
}

function safeLocalSet(key: string, value: string): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
      return true;
    }
  } catch {
    /* noop */
  }
  return false;
}

function safeLocalRemove(key: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    /* noop */
  }
}

export function normalizeConsentRecord(raw: unknown): ConsentRecord {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CONSENT };
  const obj = raw as Partial<ConsentRecord>;
  const validStatuses: ConsentStatus[] = ['unset', 'all', 'essential_only', 'custom', 'declined_core'];
  const status: ConsentStatus = validStatuses.includes(obj.status as ConsentStatus)
    ? (obj.status as ConsentStatus)
    : 'unset';

  if (status === 'declined_core') {
    return {
      status: 'declined_core',
      essential: false,
      optional: false,
      coreTerms: false,
      policyVersion: typeof obj.policyVersion === 'string' ? obj.policyVersion : '',
      updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : '',
    };
  }

  if (status === 'unset') {
    return { ...DEFAULT_CONSENT };
  }

  return {
    status,
    essential: Boolean(obj.essential),
    optional: status === 'all' ? true : status === 'essential_only' ? false : Boolean(obj.optional),
    coreTerms: Boolean(obj.coreTerms),
    policyVersion: typeof obj.policyVersion === 'string' ? obj.policyVersion : '',
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : '',
  };
}

export function readConsent(currentPolicyVersion: string = POLICY_VERSION): ConsentRecord {
  const raw = safeLocalGet(CONSENT_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = normalizeConsentRecord(JSON.parse(raw));
      if (parsed.policyVersion !== currentPolicyVersion) {
        return { ...DEFAULT_CONSENT, policyVersion: currentPolicyVersion };
      }
      inMemoryConsent = parsed;
      return parsed;
    } catch {
      return { ...DEFAULT_CONSENT, policyVersion: currentPolicyVersion };
    }
  }

  if (inMemoryConsent) {
    return inMemoryConsent.policyVersion === currentPolicyVersion
      ? inMemoryConsent
      : { ...DEFAULT_CONSENT, policyVersion: currentPolicyVersion };
  }

  return { ...DEFAULT_CONSENT, policyVersion: currentPolicyVersion };
}

export function purgeOptionalBrowserStorage(): void {
  for (const key of OPTIONAL_STORAGE_KEYS) {
    safeLocalRemove(key);
  }
}

export function buildConsentRecord(
  status: Exclude<ConsentStatus, 'unset'>,
  optionalChoice = false,
  currentPolicyVersion: string = POLICY_VERSION,
): ConsentRecord {
  const now = new Date().toISOString();
  if (status === 'declined_core') {
    return {
      status: 'declined_core',
      essential: false,
      optional: false,
      coreTerms: false,
      policyVersion: currentPolicyVersion,
      updatedAt: now,
    };
  }
  const optional = status === 'all' ? true : status === 'essential_only' ? false : Boolean(optionalChoice);
  return {
    status,
    essential: true,
    optional,
    coreTerms: true,
    policyVersion: currentPolicyVersion,
    updatedAt: now,
  };
}

export function saveConsent(record: ConsentRecord): ConsentRecord {
  const normalized = normalizeConsentRecord(record);
  inMemoryConsent = normalized;
  if (!normalized.optional) {
    purgeOptionalBrowserStorage();
  }
  safeLocalSet(CONSENT_STORAGE_KEY, JSON.stringify(normalized));
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(CONSENT_CHANGE_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function resetConsentMemoryForTest(): void {
  inMemoryConsent = null;
}

export function needsConsentPrompt(record: ConsentRecord = readConsent(), currentPolicyVersion: string = POLICY_VERSION): boolean {
  return record.status === 'unset' || record.policyVersion !== currentPolicyVersion;
}

export function hasEssentialConsent(record: ConsentRecord = readConsent()): boolean {
  return record.status !== 'unset' && record.status !== 'declined_core' && record.essential && record.coreTerms;
}

export function hasOptionalConsent(record: ConsentRecord = readConsent()): boolean {
  return hasEssentialConsent(record) && record.optional;
}

export function isCoreDeclined(record: ConsentRecord = readConsent()): boolean {
  return record.status === 'declined_core';
}
