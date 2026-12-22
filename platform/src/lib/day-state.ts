// Day state (#537): calm mood words and 1–10 energy scale for Today.
export const MOOD_WORDS = ["Calm", "Good", "Focused", "Tired", "Low", "Restless"] as const;

export type MoodWord = (typeof MOOD_WORDS)[number];

export const ENERGY_STOPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export function isMoodWord(value: unknown): value is MoodWord {
  return typeof value === "string" && (MOOD_WORDS as readonly string[]).includes(value);
}

export function normalizeEnergy(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 10
    ? value
    : null;
}

export function formatEnergy(energy: number | null | undefined): string {
  return energy != null ? `Energy  ${energy} / 10` : "";
}
