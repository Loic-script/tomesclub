// Storytelling (menu « Podcast ») : les règles et les types, utilisables côté serveur et navigateur.

/** Les réactions possibles sur une histoire (une seule par membre et par histoire). */
export const STORY_REACTIONS = ["like", "love", "clap", "fire"] as const;
export type StoryReactionKind = (typeof STORY_REACTIONS)[number];
export const isStoryReaction = (value: unknown): value is StoryReactionKind => STORY_REACTIONS.includes(value as StoryReactionKind);

/** Le nom de chaque réaction (lu par les lecteurs d'écran, et au survol). */
export const REACTION_LABELS: Record<StoryReactionKind, string> = { like: "Like", love: "Love", clap: "Clap", fire: "Fire" };

/** Le nom des autres membres sur une histoire : au plus 15 caractères, « … » compris. */
const MAX_AUTHOR_NAME = 15;
export function shortAuthorName(name: string): string {
  const letters = [...name];
  return letters.length <= MAX_AUTHOR_NAME ? name : `${letters.slice(0, MAX_AUTHOR_NAME - 1).join("").trimEnd()}…`;
}

/** Le titre : au plus 80 lettres. */
export const MAX_STORY_TITLE = 80;

/** La durée d'une histoire : de 3 secondes à 10 minutes. */
export const MIN_STORY_SECONDS = 3;
export const MAX_STORY_SECONDS = 10 * 60;

/** La taille d'un fichier audio : 20 Mo au plus. */
export const MAX_STORY_BYTES = 20 * 1024 * 1024;

/** Contre les abus : au plus 5 histoires par membre en 24 heures. */
export const MAX_STORIES_PER_DAY = 5;

/** Le dessin du son : 48 barres, une lettre par barre (0 = silence, z = fort). */
export const STORY_BARS = 48;
const PEAKS_PATTERN = new RegExp(`^[0-9a-z]{${STORY_BARS}}$`);
export const isPeaks = (value: string): boolean => PEAKS_PATTERN.test(value);

/** Les hauteurs (0 à 1) -> le texte gardé en base. */
export function encodePeaks(levels: number[]): string {
  return levels.map((level) => Math.round(Math.min(1, Math.max(0, level)) * 35).toString(36)).join("");
}

/** Le texte gardé en base -> les hauteurs (0 à 1). */
export function decodePeaks(peaks: string): number[] {
  return [...peaks].map((letter) => (Number.parseInt(letter, 36) || 0) / 35);
}

/** 165 -> « 02:45 » */
export function formatClock(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Une histoire, prête à afficher. */
export type StoryView = {
  id: string;
  title: string;
  durationSec: number;
  peaks: string;
  /** Ex : « 2 hours ago » */
  when: string;
  author: {
    id: string;
    name: string;
    hasPhoto: boolean;
    /** Le rôle donné par l'admin : leader, teacher ou member */
    role: string;
    /** Ex : « Leader », « Coach », « Pro Member » ou « Member » */
    status: string;
    /** Ex : « B2 » ou « Beginner » */
    level: string | null;
  };
  mine: boolean;
  reactions: Record<StoryReactionKind, number>;
  myReaction: StoryReactionKind | null;
};
