// 15-puzzle logic utilities.
// Board is represented as an array of 16 numbers, where the value at index i
// is the tile occupying cell i (0 = empty). Cell i is at row i/4, col i%4.

export const SIZE = 4;
export const CELLS = SIZE * SIZE;
export const EMPTY = 0;

export const SOLVED_BOARD: number[] = Array.from({ length: CELLS }, (_, i) =>
  i === CELLS - 1 ? EMPTY : i + 1,
);

export function isSolved(board: number[]): boolean {
  return board.every((v, i) => v === SOLVED_BOARD[i]);
}

/** Number of inversions among the non-empty tiles. */
function countInversions(board: number[]): number {
  const tiles = board.filter((v) => v !== EMPTY);
  let inv = 0;
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      if (tiles[i] > tiles[j]) inv++;
    }
  }
  return inv;
}

/**
 * Solvability check for a 4x4 puzzle:
 * solvable iff (inversions + row-of-empty-from-top) is odd... actually for
 * even grid width: solvable when blank is on an even row counting from the
 * bottom (1-indexed) and inversions is odd, OR blank on odd row from bottom
 * and inversions is even.
 */
export function isSolvable(board: number[]): boolean {
  const inversions = countInversions(board);
  const emptyIndex = board.indexOf(EMPTY);
  const rowFromBottom = SIZE - Math.floor(emptyIndex / SIZE); // 1-indexed
  if (rowFromBottom % 2 === 0) return inversions % 2 === 1;
  return inversions % 2 === 0;
}

/** Fisher–Yates shuffle producing a random solvable, non-solved board. */
export function shuffleBoard(): number[] {
  const board = [...SOLVED_BOARD];
  do {
    for (let i = board.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [board[i], board[j]] = [board[j], board[i]];
    }
  } while (!isSolvable(board) || isSolved(board));
  return board;
}

/** FNV-1a 32 bits : transforme un texte stable en graine entiere. */
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Generateur pseudo-aleatoire deterministe (mulberry32), valeurs dans [0, 1). */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Difficulty shuffle: starts from the solved board and performs legal single
 * moves. The board is always solvable and the amount of scrambling scales with
 * the requested move count. An optional seeded random source makes the board
 * reproducible (defi du jour, tests).
 */
export function shuffleBoardByMoves(moveCount: number, random: () => number = Math.random): number[] {
  let board = [...SOLVED_BOARD];
  let previousEmpty = -1;

  for (let i = 0; i < moveCount; i++) {
    const empty = board.indexOf(EMPTY);
    const choices = neighborsOf(empty).filter((index) => index !== previousEmpty);
    const tileIndex = choices[Math.floor(random() * choices.length)];
    const result = moveTile(board, tileIndex);
    if (result) {
      previousEmpty = empty;
      board = result.board;
    }
  }

  if (isSolved(board)) return shuffleBoardByMoves(moveCount + 7, random);
  return board;
}

/** Returns the indices adjacent (up/down/left/right) to a given cell index. */
export function neighborsOf(index: number): number[] {
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
  const out: number[] = [];
  if (row > 0) out.push(index - SIZE);
  if (row < SIZE - 1) out.push(index + SIZE);
  if (col > 0) out.push(index - 1);
  if (col < SIZE - 1) out.push(index + 1);
  return out;
}

export function isTileMovable(board: number[], tileIndex: number): boolean {
  const empty = board.indexOf(EMPTY);
  const tileRow = Math.floor(tileIndex / SIZE);
  const tileCol = tileIndex % SIZE;
  const emptyRow = Math.floor(empty / SIZE);
  const emptyCol = empty % SIZE;
  return tileIndex !== empty && (tileRow === emptyRow || tileCol === emptyCol);
}

/**
 * Attempt to move the tile at `tileIndex` into the empty cell.
 * Supports row/column multi-tile slides: if the clicked tile shares a row or
 * column with the empty cell, all tiles between shift toward the empty cell.
 * Returns the new board and the number of tiles moved, or null if illegal.
 */
export function moveTile(
  board: number[],
  tileIndex: number,
): { board: number[]; tilesMoved: number } | null {
  const empty = board.indexOf(EMPTY);
  if (tileIndex === empty) return null;

  const tileRow = Math.floor(tileIndex / SIZE);
  const tileCol = tileIndex % SIZE;
  const emptyRow = Math.floor(empty / SIZE);
  const emptyCol = empty % SIZE;

  if (tileRow !== emptyRow && tileCol !== emptyCol) return null;

  const next = [...board];
  const step = tileRow === emptyRow ? (tileCol < emptyCol ? -1 : 1) : tileCol === emptyCol ? (tileRow < emptyRow ? -SIZE : SIZE) : 0;

  let moved = 0;
  let cursor = empty;
  while (cursor !== tileIndex) {
    const from = cursor + step;
    next[cursor] = next[from];
    cursor = from;
    moved++;
  }
  next[tileIndex] = EMPTY;
  return { board: next, tilesMoved: moved };
}

/**
 * Move via arrow key: direction describes which way a tile slides into the
 * empty space (e.g. "up" slides the tile *below* the empty cell upward).
 */
export function moveByDirection(
  board: number[],
  direction: 'up' | 'down' | 'left' | 'right',
): { board: number[]; tilesMoved: number } | null {
  const empty = board.indexOf(EMPTY);
  const row = Math.floor(empty / SIZE);
  const col = empty % SIZE;

  let tileIndex = -1;
  switch (direction) {
    case 'up':
      if (row < SIZE - 1) tileIndex = empty + SIZE;
      break;
    case 'down':
      if (row > 0) tileIndex = empty - SIZE;
      break;
    case 'left':
      if (col < SIZE - 1) tileIndex = empty + 1;
      break;
    case 'right':
      if (col > 0) tileIndex = empty - 1;
      break;
  }
  if (tileIndex === -1) return null;
  return moveTile(board, tileIndex);
}

export function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
