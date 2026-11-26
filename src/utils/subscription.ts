export const TRIAL_STORAGE_KEY = 'reelchitra_trial_remaining';
export const PRO_STORAGE_KEY = 'reelchitra_pro_active';
export const PRO_UTR_STORAGE_KEY = 'reelchitra_pro_utr';
export const PRO_ACTIVATED_AT_KEY = 'reelchitra_pro_activated_at';
export const PRO_EXPIRES_AT_KEY = 'reelchitra_pro_expires_at';

export const DEFAULT_TRIAL_COUNT = 3;
export const PLAN_VALIDITY_DAYS = 30;
export const PLAN_VALIDITY_MS = PLAN_VALIDITY_DAYS * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface SubscriptionState {
  isPro: boolean;
  isExpired: boolean;
  utr: string;
  activatedAt: number | null;
  expiresAt: number | null;
  daysRemaining: number;
}

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage write errors in restricted browsing modes
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function readStoredTrialCount(): number {
  const raw = safeGet(TRIAL_STORAGE_KEY);
  if (raw === null) return DEFAULT_TRIAL_COUNT;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_TRIAL_COUNT;
  return Math.min(DEFAULT_TRIAL_COUNT, Math.max(0, parsed));
}

export function saveTrialCount(count: number): void {
  safeSet(TRIAL_STORAGE_KEY, String(Math.min(DEFAULT_TRIAL_COUNT, Math.max(0, count))));
}

function parseTimestamp(raw: string | null): number | null {
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function readSubscriptionState(now = Date.now()): SubscriptionState {
  const rawActive = safeGet(PRO_STORAGE_KEY) === 'true';
  const utr = safeGet(PRO_UTR_STORAGE_KEY) || '';
  let activatedAt = parseTimestamp(safeGet(PRO_ACTIVATED_AT_KEY));
  let expiresAt = parseTimestamp(safeGet(PRO_EXPIRES_AT_KEY));

  // If a prior session was active before 30-day timestamps existed, initialize a 30-day window
  if (rawActive && expiresAt === null) {
    activatedAt = now;
    expiresAt = now + PLAN_VALIDITY_MS;
    safeSet(PRO_ACTIVATED_AT_KEY, String(activatedAt));
    safeSet(PRO_EXPIRES_AT_KEY, String(expiresAt));
  }

  // Auto-expire if 30-day expiry timestamp has passed
  if (expiresAt !== null && now >= expiresAt) {
    if (rawActive) {
      safeSet(PRO_STORAGE_KEY, 'false');
    }
    return {
      isPro: false,
      isExpired: true,
      utr,
      activatedAt,
      expiresAt,
      daysRemaining: 0,
    };
  }

  if (rawActive && expiresAt !== null && now < expiresAt) {
    const daysRemaining = Math.max(1, Math.ceil((expiresAt - now) / DAY_MS));
    return {
      isPro: true,
      isExpired: false,
      utr,
      activatedAt,
      expiresAt,
      daysRemaining,
    };
  }

  return {
    isPro: false,
    isExpired: false,
    utr: '',
    activatedAt: null,
    expiresAt: null,
    daysRemaining: 0,
  };
}

export function activateProSubscription(utr: string, now = Date.now()): SubscriptionState {
  const activatedAt = now;
  const expiresAt = now + PLAN_VALIDITY_MS;
  safeSet(PRO_STORAGE_KEY, 'true');
  safeSet(PRO_UTR_STORAGE_KEY, utr);
  safeSet(PRO_ACTIVATED_AT_KEY, String(activatedAt));
  safeSet(PRO_EXPIRES_AT_KEY, String(expiresAt));

  return {
    isPro: true,
    isExpired: false,
    utr,
    activatedAt,
    expiresAt,
    daysRemaining: PLAN_VALIDITY_DAYS,
  };
}

export function resetToFreeTrial(): SubscriptionState {
  safeRemove(TRIAL_STORAGE_KEY);
  safeRemove(PRO_STORAGE_KEY);
  safeRemove(PRO_UTR_STORAGE_KEY);
  safeRemove(PRO_ACTIVATED_AT_KEY);
  safeRemove(PRO_EXPIRES_AT_KEY);
  saveTrialCount(DEFAULT_TRIAL_COUNT);

  return {
    isPro: false,
    isExpired: false,
    utr: '',
    activatedAt: null,
    expiresAt: null,
    daysRemaining: 0,
  };
}

export function formatSubscriptionDate(timestamp: number | null): string {
  if (!timestamp) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp));
}
