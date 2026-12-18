const OFFICER_HISTORY_KEY = 'lhu:officer-history:v1';
const MAX_OFFICER_HISTORY = 50;

function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function persistOfficerHistory(items: string[]): void {
  try {
    window.localStorage.setItem(OFFICER_HISTORY_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadOfficerHistory(): string[] {
  try {
    const raw = window.localStorage.getItem(OFFICER_HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_OFFICER_HISTORY);
  } catch {
    return [];
  }
}

export function recordOfficerName(current: string[], incoming: string): string[] {
  const cleaned = normalizeName(incoming);
  if (!cleaned) return current;

  const lower = cleaned.toLowerCase();
  const next = [cleaned, ...current.filter((item) => item.toLowerCase() !== lower)].slice(
    0,
    MAX_OFFICER_HISTORY,
  );
  persistOfficerHistory(next);
  return next;
}

export function removeOfficerName(current: string[], target: string): string[] {
  const lower = target.trim().toLowerCase();
  const next = current.filter((item) => item.toLowerCase() !== lower);
  persistOfficerHistory(next);
  return next;
}
