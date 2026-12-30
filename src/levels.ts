import { createSeededRandom, hashSeed, shuffleBoardByMoves } from "./puzzle";

export type Medal = "gold" | "silver" | "bronze" | null;

export type MedalThresholds = {
  gold: number;
  silver: number;
  bronze: number;
};

export type Level = {
  id: string;
  name: string;
  label: string;
  description: string;
  scramble: number;
  par: number;
  medals: MedalThresholds;
  tileA: string;
  tileB: string;
  accent: string;
};

export const LEVELS: Level[] = [
  {
    id: "initiation",
    name: "Initiation",
    label: "Niveau 1",
    description: "Un mélange doux pour apprendre les glissements.",
    scramble: 24,
    par: 55,
    medals: { gold: 45, silver: 55, bronze: 75 },
    tileA: "#38bdf8",
    tileB: "#2563eb",
    accent: "#38bdf8",
  },
  {
    id: "concentration",
    name: "Concentration",
    label: "Niveau 2",
    description: "Plus de distance entre les pièces, moins de hasard.",
    scramble: 54,
    par: 95,
    medals: { gold: 80, silver: 95, bronze: 125 },
    tileA: "#818cf8",
    tileB: "#7c3aed",
    accent: "#a78bfa",
  },
  {
    id: "strategie",
    name: "Stratégie",
    label: "Niveau 3",
    description: "Il faut construire les lignes avec méthode.",
    scramble: 92,
    par: 140,
    medals: { gold: 115, silver: 140, bronze: 185 },
    tileA: "#f59e0b",
    tileB: "#f97316",
    accent: "#fbbf24",
  },
  {
    id: "maitrise",
    name: "Maîtrise",
    label: "Niveau 4",
    description: "Un vrai 15-puzzle, dense et exigeant.",
    scramble: 150,
    par: 210,
    medals: { gold: 175, silver: 210, bronze: 275 },
    tileA: "#fb7185",
    tileB: "#be123c",
    accent: "#fb7185",
  },
  {
    id: "expert",
    name: "Expert",
    label: "Niveau 5",
    description: "Le plateau est longuement brassé. Chaque coup compte.",
    scramble: 240,
    par: 300,
    medals: { gold: 250, silver: 300, bronze: 390 },
    tileA: "#34d399",
    tileB: "#0f766e",
    accent: "#5eead4",
  },
];

export function medalForMoves(medals: MedalThresholds, moves: number): Medal {
  if (moves <= medals.gold) return "gold";
  if (moves <= medals.silver) return "silver";
  if (moves <= medals.bronze) return "bronze";
  return null;
}

export function medalLabel(medal: Medal): string {
  if (medal === "gold") return "Médaille d'or";
  if (medal === "silver") return "Médaille d'argent";
  if (medal === "bronze") return "Médaille de bronze";
  return "Aucune médaille";
}

/** Cle locale YYYY-MM-DD, stable pour une date donnee dans le fuseau du joueur. */
export function formatDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDateLabel(dateKey: string): string {
  const [year, month, day] = dateKey.split("-");
  return `${day}/${month}/${year}`;
}

function parseDateParts(dateKey: string): [number, number, number] {
  const [year, month, day] = dateKey.split("-").map(Number);
  return [year, month, day];
}

function formatUtcDateKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftDateKey(dateKey: string, days: number): string {
  const [year, month, day] = parseDateParts(dateKey);
  return formatUtcDateKey(new Date(Date.UTC(year, month - 1, day + days)));
}

/** Le niveau du defi du jour tourne sur les cinq niveaux, un jour par niveau. */
export function dailyLevelIndex(dateKey: string): number {
  const [year, month, day] = parseDateParts(dateKey);
  const utcDays = Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
  return ((utcDays % LEVELS.length) + LEVELS.length) % LEVELS.length;
}

export function dailyBoard(dateKey: string, level: Level): number[] {
  const seed = hashSeed(`taquin-daily-${dateKey}-${level.id}`);
  return shuffleBoardByMoves(level.scramble, createSeededRandom(seed));
}
