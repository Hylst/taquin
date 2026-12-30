import { describe, expect, it } from "vitest";
import {
  CELLS,
  SOLVED_BOARD,
  createSeededRandom,
  hashSeed,
  isSolvable,
  isSolved,
  moveByDirection,
  moveTile,
  shuffleBoardByMoves,
} from "./puzzle";

describe("melange deterministe", () => {
  it("hashSeed est stable et distingue les textes", () => {
    expect(hashSeed("2026-12-30")).toBe(hashSeed("2026-12-30"));
    expect(hashSeed("2026-12-30")).not.toBe(hashSeed("2026-12-31"));
    expect(Number.isInteger(hashSeed("taquin"))).toBe(true);
  });

  it("createSeededRandom reproduit la meme suite", () => {
    const a = createSeededRandom(123456);
    const b = createSeededRandom(123456);
    const first = Array.from({ length: 8 }, () => a());
    const second = Array.from({ length: 8 }, () => b());
    expect(first).toEqual(second);
    expect(first.every((value) => value >= 0 && value < 1)).toBe(true);
  });

  it("shuffleBoardByMoves avec generateur seme reproduit le meme plateau", () => {
    const a = shuffleBoardByMoves(54, createSeededRandom(hashSeed("2026-12-30")));
    const b = shuffleBoardByMoves(54, createSeededRandom(hashSeed("2026-12-30")));
    expect(a).toEqual(b);
    expect(a).toHaveLength(CELLS);
    expect(isSolvable(a)).toBe(true);
    expect(isSolved(a)).toBe(false);
  });

  it("deux graines differentes donnent des plateaux differents", () => {
    const a = shuffleBoardByMoves(92, createSeededRandom(hashSeed("2026-12-30")));
    const b = shuffleBoardByMoves(92, createSeededRandom(hashSeed("2026-12-31")));
    expect(a).not.toEqual(b);
  });

  it("le melange ordinaire reste soluble et non resolu", () => {
    const board = shuffleBoardByMoves(24);
    expect(board).toHaveLength(16);
    expect(isSolvable(board)).toBe(true);
    expect(isSolved(board)).toBe(false);
  });
});

describe("regles du taquin", () => {
  it("glisse une rangee entiere vers la case vide", () => {
    const board = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 0, 14, 15];
    const moved = moveTile(board, 15);
    expect(moved?.tilesMoved).toBe(2);
    expect(moved?.board).toEqual(SOLVED_BOARD);
  });

  it("deplace la tuile voisine avec les fleches", () => {
    const moved = moveByDirection(SOLVED_BOARD, "right");
    expect(moved?.tilesMoved).toBe(1);
    expect(moved?.board[15]).toBe(15);
    expect(moved?.board[14]).toBe(0);
    expect(moveByDirection(SOLVED_BOARD, "up")).toBeNull();
  });
});
