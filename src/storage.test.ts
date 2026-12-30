import { describe, expect, it } from "vitest";
import {
  BEST_PREFIX,
  DAILY_KEY,
  STATS_KEY,
  applyDailyResult,
  applyLevelResult,
  dailyStreak,
  loadBest,
  loadDaily,
  loadStats,
  parseBest,
  parseDaily,
  parseStats,
  saveBest,
  saveDaily,
  saveStats,
} from "./storage";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    dump: () => Object.fromEntries(data),
  };
}

describe("records historiques", () => {
  it("lit et ecrit la cle historique inchangee", () => {
    const storage = memoryStorage();
    saveBest("initiation", { moves: 42, time: 65_000 }, storage);
    expect(BEST_PREFIX).toBe("taquin-hylst-record-");
    expect(storage.dump()["taquin-hylst-record-initiation"]).toBe(JSON.stringify({ moves: 42, time: 65_000 }));
    expect(loadBest("initiation", storage)).toEqual({ moves: 42, time: 65_000 });
  });

  it("tolere un record abime ou incomplet", () => {
    expect(parseBest(null)).toBeNull();
    expect(parseBest("{")).toBeNull();
    expect(parseBest('{"moves":"x","time":1}')).toBeNull();
    expect(parseBest('{"moves":3,"time":1200}')).toEqual({ moves: 3, time: 1200 });
  });

  it("ne plante pas si le stockage est plein ou bloque", () => {
    const storage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
    };
    expect(() => saveBest("initiation", { moves: 1, time: 1 }, storage)).not.toThrow();
    expect(loadBest("initiation", storage)).toBeNull();
  });
});

describe("statistiques versionnees", () => {
  it("cree des statistiques vides et tolere les donnees abimees", () => {
    expect(parseStats(null)).toEqual({ version: 1, levels: {} });
    expect(parseStats("oops")).toEqual({ version: 1, levels: {} });
    expect(parseStats(JSON.stringify({ version: 2, levels: { initiation: { solved: "x" } } }))).toEqual({
      version: 1,
      levels: {},
    });
  });

  it("cumule une victoire sans ecraser la meilleure medaille", () => {
    let stats = parseStats(null);
    stats = applyLevelResult(stats, "initiation", 51, 42_000, "silver");
    expect(stats.levels.initiation).toEqual({ solved: 1, bestMedal: "silver", totalMoves: 51, totalTime: 42_000 });
    stats = applyLevelResult(stats, "initiation", 80, 65_000, "bronze");
    expect(stats.levels.initiation).toEqual({ solved: 2, bestMedal: "silver", totalMoves: 131, totalTime: 107_000 });
    stats = applyLevelResult(stats, "initiation", 40, 30_000, "gold");
    expect(stats.levels.initiation.bestMedal).toBe("gold");
  });

  it("sauvegarde et relit les statistiques", () => {
    const storage = memoryStorage();
    const stats = applyLevelResult(parseStats(null), "strategie", 120, 90_000, "silver");
    saveStats(stats, storage);
    expect(storage.dump()[STATS_KEY]).toBeTruthy();
    expect(loadStats(storage)).toEqual(stats);
  });
});

describe("defi du jour et serie", () => {
  it("garde le meilleur resultat de la journee", () => {
    let log = parseDaily(null);
    log = applyDailyResult(log, "2026-12-30", { moves: 60, time: 80_000, medal: "bronze" });
    log = applyDailyResult(log, "2026-12-30", { moves: 75, time: 70_000, medal: "silver" });
    expect(log.results["2026-12-30"]).toEqual({ moves: 60, time: 80_000, medal: "bronze" });
    log = applyDailyResult(log, "2026-12-30", { moves: 60, time: 70_000, medal: "silver" });
    expect(log.results["2026-12-30"]).toEqual({ moves: 60, time: 70_000, medal: "silver" });
  });

  it("filtre les entrees abimees", () => {
    const raw = JSON.stringify({
      version: 1,
      results: {
        "2026-12-30": { moves: 40, time: 30_000, medal: "gold" },
        bad: { moves: "x" },
      },
    });
    expect(parseDaily(raw).results).toEqual({ "2026-12-30": { moves: 40, time: 30_000, medal: "gold" } });
  });

  it("calcule la serie de jours consecutifs", () => {
    const build = (keys: string[]) =>
      keys.reduce(
        (log, key) => applyDailyResult(log, key, { moves: 10, time: 1000, medal: "gold" }),
        parseDaily(null),
      );
    expect(dailyStreak(parseDaily(null), "2026-12-30")).toBe(0);
    expect(dailyStreak(build(["2026-12-30"]), "2026-12-30")).toBe(1);
    expect(dailyStreak(build(["2026-12-29", "2026-12-30"]), "2026-12-30")).toBe(2);
    expect(dailyStreak(build(["2026-12-29"]), "2026-12-30")).toBe(1);
    expect(dailyStreak(build(["2026-12-27", "2026-12-29"]), "2026-12-30")).toBe(1);
    expect(dailyStreak(build(["2026-12-31", "2027-01-01"]), "2027-01-01")).toBe(2);
  });

  it("sauvegarde et relit le journal du jour", () => {
    const storage = memoryStorage();
    const log = applyDailyResult(parseDaily(null), "2026-12-30", { moves: 44, time: 30_000, medal: "gold" });
    saveDaily(log, storage);
    expect(storage.dump()[DAILY_KEY]).toBeTruthy();
    expect(loadDaily(storage)).toEqual(log);
  });
});
