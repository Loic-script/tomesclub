// Le test de niveau d'anglais : ce que le navigateur peut connaître (sans les bonnes réponses).

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Level = (typeof LEVELS)[number];

/** Le nom de chaque niveau (cadre européen CECRL). */
export const LEVEL_NAMES: Record<Level, string> = {
  A1: "Beginner",
  A2: "Elementary",
  B1: "Intermediate",
  B2: "Upper-intermediate",
  C1: "Advanced",
  C2: "Proficiency",
};

/** Les modules du parcours général (un par niveau). */
export const GENERAL_PATH: { level: Level; title: string }[] = [
  { level: "A1", title: "Module 1 · Hello!" },
  { level: "A2", title: "Module 1 · Last Weekend" },
  { level: "B1", title: "Module 1 · My Life & Career" },
  { level: "B2", title: "Module 1 · Debating Social Issues" },
  { level: "C1", title: "Module 1 · Complex Arguments" },
  { level: "C2", title: "Module 1 · Precision & Nuance" },
];

/** Les modules de Business English. */
export const BUSINESS_PATH: { code: string; level: Level; title: string }[] = [
  { code: "BE-1", level: "B1", title: "Business English 1" },
  { code: "BE-2", level: "B2", title: "Business English 2" },
  { code: "BE-3", level: "C1", title: "Business English 3" },
];

/** Le type de partie : choix multiples, lecture, écoute, écrit, oral. */
export type SectionKind = "mc" | "read" | "listen" | "write" | "speak";

/** Une question vue par le navigateur : la phrase, les choix, et le texte à lire ou à écouter. */
export type PublicQuestion = { prompt: string; options: string[]; passage?: string };

/** Une partie du test vue par le navigateur. */
export type PublicSection = {
  name: string;
  minutes: number;
  kind: SectionKind;
  business?: boolean;
  /** Choix multiples, lecture, écoute */
  questions?: PublicQuestion[];
  /** Écrit, oral : la consigne */
  task?: string;
};

/** Les réponses envoyées au serveur : le choix de chaque question (null = pas répondu), et les textes. */
export type PlacementAnswers = {
  picks: (number | null)[][];
  texts: string[];
};

/** Le résultat d'un test. */
export type PlacementOutcome = {
  level: Level;
  business: Level | null;
  sections: { name: string; level: Level | null; business: boolean }[];
  createdAt: string;
};

/** Le module conseillé pour un niveau général. */
export function generalModule(level: Level): string {
  const step = GENERAL_PATH.find((m) => m.level === level) ?? GENERAL_PATH[0];
  return `${step.level} ${step.title}`;
}

/** Le conseil Business English selon le niveau obtenu. */
export function businessAdvice(level: Level | null): string {
  if (level === null) return "Not assessed.";
  const i = LEVELS.indexOf(level);
  if (i <= 2) return `Level ${level}. Start with BE-1 (B1) once your general English reaches B1.`;
  if (i === 3) return "Level B2. Start with BE-2 (B2).";
  return `Level ${level}. Start with BE-3 (C1).`;
}

/** Les parties où le membre est en dessous de son niveau général (à renforcer). */
export function weakSections(outcome: PlacementOutcome): string[] {
  const overall = LEVELS.indexOf(outcome.level);
  return outcome.sections
    .filter((s) => !s.business && s.level !== null && LEVELS.indexOf(s.level) < overall)
    .map((s) => s.name);
}
