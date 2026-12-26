import type { LineStat, StatsMap } from './trainer';
import { emptyStat } from './trainer';

export const STORAGE_KEY = 'opening-book:progress:v1';

function isStat(v: unknown): v is LineStat {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  return (
    typeof s.seen === 'number' &&
    typeof s.ownMoves === 'number' &&
    typeof s.firstTry === 'number' &&
    typeof s.streak === 'number' &&
    typeof s.bestStreak === 'number' &&
    (s.lastPracticedAt === null || typeof s.lastPracticedAt === 'number')
  );
}

/** Read progress from localStorage. Returns an empty map if anything is missing or broken. */
export function loadStats(): StatsMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: StatsMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (isStat(value)) out[key] = { ...emptyStat(), ...value };
    }
    return out;
  } catch {
    return {};
  }
}

export function saveStats(stats: StatsMap): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Storage can be full or blocked (private mode). Progress then lasts for this visit only.
  }
}

export function clearStats(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
