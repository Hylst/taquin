import { shiftDateKey, type Medal } from "./levels";

export type Best = { moves: number; time: number };

export type LevelStats = {
  solved: number;
  bestMedal: Medal;
  totalMoves: number;
  totalTime: number;
};

export type Stats = {
  version: 1;
  levels: Record<string, LevelStats>;
};

export type DailyEntry = {
  moves: number;
  time: number;
  medal: Medal;
};

export type DailyLog = {
  version: 1;
  results: Record<string, DailyEntry>;
};

type StorageLike = Pick<Storage, "getItem" | "setItem">;

export const BEST_PREFIX = "taquin-hylst-record-";
export const STATS_KEY = "taquin-hylst-stats-v1";
export const DAILY_KEY = "taquin-hylst-daily-v1";

const MEDALS: Medal[] = ["gold", "silver", "bronze", null];
const MEDAL_RANK: Record<string, number> = { gold: 3, silver: 2, bronze: 1 };

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function readRaw(key: string, storage?: StorageLike): string | null {
  try {
    const target = storage ?? defaultStorage();
    return target ? target.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string, storage?: StorageLike): void {
  try {
    const target = storage ?? defaultStorage();
    target?.setItem(key, value);
  } catch {
    // Stockage plein ou bloque : l'affichage reste valable pour la session.
  }
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isMedal(value: unknown): value is Medal {
  return value === "gold" || value === "silver" || value === "bronze" || value === null;
}

export function parseBest(raw: string | null): Best | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (isNonNegativeNumber(parsed?.moves) && isNonNegativeNumber(parsed?.time)) {
      return { moves: parsed.moves, time: parsed.time };
    }
  } catch {
    return null;
  }
  return null;
}

export function loadBest(levelId: string, storage?: StorageLike): Best | null {
  return parseBest(readRaw(`${BEST_PREFIX}${levelId}`, storage));
}

export function saveBest(levelId: string, record: Best, storage?: StorageLike): void {
  writeRaw(`${BEST_PREFIX}${levelId}`, JSON.stringify(record), storage);
}

export function emptyStats(): Stats {
  return { version: 1, levels: {} };
}

export function parseStats(raw: string | null): Stats {
  if (!raw) return emptyStats();
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.version !== 1 || typeof parsed.levels !== "object" || parsed.levels === null) return emptyStats();
    const levels: Record<string, LevelStats> = {};
    for (const [levelId, entry] of Object.entries(parsed.levels)) {
      if (
        entry &&
        typeof entry === "object" &&
        isNonNegativeNumber((entry as LevelStats).solved) &&
        isMedal((entry as LevelStats).bestMedal) &&
        isNonNegativeNumber((entry as LevelStats).totalMoves) &&
        isNonNegativeNumber((entry as LevelStats).totalTime)
      ) {
        const item = entry as LevelStats;
        levels[levelId] = {
          solved: item.solved,
          bestMedal: item.bestMedal,
          totalMoves: item.totalMoves,
          totalTime: item.totalTime,
        };
      }
    }
    return { version: 1, levels };
  } catch {
    return emptyStats();
  }
}

export function loadStats(storage?: StorageLike): Stats {
  return parseStats(readRaw(STATS_KEY, storage));
}

export function saveStats(stats: Stats, storage?: StorageLike): void {
  writeRaw(STATS_KEY, JSON.stringify(stats), storage);
}

export function applyLevelResult(
  stats: Stats,
  levelId: string,
  moves: number,
  time: number,
  medal: Medal,
): Stats {
  const previous = stats.levels[levelId] ?? { solved: 0, bestMedal: null, totalMoves: 0, totalTime: 0 };
  const previousRank = previous.bestMedal ? (MEDAL_RANK[previous.bestMedal] ?? 0) : 0;
  const nextRank = medal ? (MEDAL_RANK[medal] ?? 0) : 0;
  const bestMedal = nextRank > previousRank ? medal : previous.bestMedal;
  return {
    version: 1,
    levels: {
      ...stats.levels,
      [levelId]: {
        solved: previous.solved + 1,
        bestMedal,
        totalMoves: previous.totalMoves + moves,
        totalTime: previous.totalTime + time,
      },
    },
  };
}

export function parseDaily(raw: string | null): DailyLog {
  if (!raw) return { version: 1, results: {} };
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.version !== 1 || typeof parsed.results !== "object" || parsed.results === null) {
      return { version: 1, results: {} };
    }
    const results: Record<string, DailyEntry> = {};
    for (const [dateKey, entry] of Object.entries(parsed.results)) {
      if (
        entry &&
        typeof entry === "object" &&
        isNonNegativeNumber((entry as DailyEntry).moves) &&
        isNonNegativeNumber((entry as DailyEntry).time) &&
        MEDALS.includes((entry as DailyEntry).medal)
      ) {
        const item = entry as DailyEntry;
        results[dateKey] = { moves: item.moves, time: item.time, medal: item.medal };
      }
    }
    return { version: 1, results };
  } catch {
    return { version: 1, results: {} };
  }
}

export function loadDaily(storage?: StorageLike): DailyLog {
  return parseDaily(readRaw(DAILY_KEY, storage));
}

export function saveDaily(log: DailyLog, storage?: StorageLike): void {
  writeRaw(DAILY_KEY, JSON.stringify(log), storage);
}

export function applyDailyResult(log: DailyLog, dateKey: string, entry: DailyEntry): DailyLog {
  const previous = log.results[dateKey];
  const isBetter =
    !previous || entry.moves < previous.moves || (entry.moves === previous.moves && entry.time < previous.time);
  if (!isBetter) return log;
  return { version: 1, results: { ...log.results, [dateKey]: entry } };
}

/** Série de jours consécutifs résolus, accrochée à aujourd'hui ou à la veille. */
export function dailyStreak(log: DailyLog, todayKey: string): number {
  let cursor = log.results[todayKey] ? todayKey : shiftDateKey(todayKey, -1);
  let streak = 0;
  while (log.results[cursor]) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}
