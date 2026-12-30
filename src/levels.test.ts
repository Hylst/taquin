import { describe, expect, it } from "vitest";
import {
  LEVELS,
  dailyBoard,
  dailyLevelIndex,
  formatDateKey,
  formatDateLabel,
  medalForMoves,
  shiftDateKey,
} from "./levels";
import { isSolvable, isSolved } from "./puzzle";

describe("medailles par niveau", () => {
  it("chaque niveau a des seuils croissants et coherents", () => {
    for (const level of LEVELS) {
      expect(level.medals.gold).toBeGreaterThan(0);
      expect(level.medals.gold).toBeLessThan(level.medals.silver);
      expect(level.medals.silver).toBeLessThan(level.medals.bronze);
      expect(level.medals.silver).toBe(level.par);
    }
  });

  it("attribue or, argent, bronze ou aucune medaille aux bornes", () => {
    const { medals } = LEVELS[0];
    expect(medalForMoves(medals, medals.gold)).toBe("gold");
    expect(medalForMoves(medals, medals.gold + 1)).toBe("silver");
    expect(medalForMoves(medals, medals.silver)).toBe("silver");
    expect(medalForMoves(medals, medals.silver + 1)).toBe("bronze");
    expect(medalForMoves(medals, medals.bronze)).toBe("bronze");
    expect(medalForMoves(medals, medals.bronze + 1)).toBeNull();
  });
});

describe("dates et defi du jour", () => {
  it("formate la cle locale avec mois et jour sur deux chiffres", () => {
    expect(formatDateKey(new Date(2026, 11, 30))).toBe("2026-12-30");
    expect(formatDateKey(new Date(2027, 0, 5))).toBe("2027-01-05");
  });

  it("formate le libelle francais", () => {
    expect(formatDateLabel("2026-12-30")).toBe("30/12/2026");
  });

  it("decale les cles de date sans perdre les mois", () => {
    expect(shiftDateKey("2027-01-01", -1)).toBe("2026-12-31");
    expect(shiftDateKey("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("choisit le niveau du jour de facon cyclique et stable", () => {
    const days = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"].map(dailyLevelIndex);
    expect(new Set(days).size).toBe(LEVELS.length);
    expect(dailyLevelIndex("2026-12-30")).toBe(days[2]);
  });

  it("genere un plateau deterministe, soluble et non resolu", () => {
    const level = LEVELS[1];
    const a = dailyBoard("2026-12-30", level);
    const b = dailyBoard("2026-12-30", level);
    const c = dailyBoard("2026-12-31", level);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(isSolvable(a)).toBe(true);
    expect(isSolved(a)).toBe(false);
  });
});
