import type { ReportType } from '../types/lhu';

const STORAGE_PREFIX = 'bbkk_lhu_draft_v1';
const ACTIVE_TAB_KEY = `${STORAGE_PREFIX}:active_tab`;

function draftKey(type: ReportType): string {
  return `${STORAGE_PREFIX}:${type}`;
}

export function loadActiveTab(fallback: ReportType): ReportType {
  try {
    const raw = localStorage.getItem(ACTIVE_TAB_KEY);
    if (
      raw === 'air_minum' ||
      raw === 'kimia_air' ||
      raw === 'fisika_air' ||
      raw === 'makanan' ||
      raw === 'usap_alat' ||
      raw === 'mikro_udara' ||
      raw === 'kimia_makanan'
    ) {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

export function saveActiveTab(type: ReportType): void {
  try {
    localStorage.setItem(ACTIVE_TAB_KEY, type);
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export function loadDraft<T extends object>(type: ReportType, fallback: T): T {
  try {
    const raw = localStorage.getItem(draftKey(type));
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const merged = { ...fallback, ...(parsed as Partial<T>) };
      // Deep-merge nested letterNumber & signature so schema defaults stay intact
      if (
        'letterNumber' in fallback &&
        'letterNumber' in merged &&
        typeof fallback.letterNumber === 'object' &&
        fallback.letterNumber !== null &&
        typeof merged.letterNumber === 'object' &&
        merged.letterNumber !== null
      ) {
        (merged as Record<string, unknown>).letterNumber = {
          ...(fallback.letterNumber as object),
          ...(merged.letterNumber as object),
        };
      }
      if (
        'signature' in fallback &&
        'signature' in merged &&
        typeof fallback.signature === 'object' &&
        fallback.signature !== null &&
        typeof merged.signature === 'object' &&
        merged.signature !== null
      ) {
        (merged as Record<string, unknown>).signature = {
          ...(fallback.signature as object),
          ...(merged.signature as object),
        };
      }
      return merged;
    }
  } catch {
    // Corrupt JSON falls back cleanly to default values
  }
  return fallback;
}

export function saveDraft<T>(type: ReportType, data: T): void {
  try {
    localStorage.setItem(draftKey(type), JSON.stringify(data));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export function clearDraft(type: ReportType): void {
  try {
    localStorage.removeItem(draftKey(type));
  } catch {
    // Ignore storage access errors
  }
}
