// Les leçons d'anglais : les niveaux, leurs prix et leurs modules (ce que le navigateur peut connaître).
// Les modules 1 et 2 de chaque niveau sont gratuits ; les suivants sont premium :
// le membre achète le niveau (MVola), l'admin confirme le paiement, et tout le niveau s'ouvre.

/** Un niveau à acheter : A1…C2, ou BE (Business English). */
export type PackId = "A1" | "A2" | "B1" | "B2" | "C1" | "C2" | "BE";

export type LessonModule = { n: number; title: string; summary?: string };

export type LessonPack = {
  id: PackId;
  /** Le nom affiché */
  label: string;
  /** Le niveau en mots */
  name: string;
  /** Prix des modules premium de ce niveau (Ariary) */
  price: number;
  modules: LessonModule[];
};

/** Combien de modules gratuits au début de chaque niveau. */
export const FREE_MODULES = 2;

export const LESSON_PACKS: LessonPack[] = [
  {
    id: "A1",
    label: "A1",
    name: "Beginner",
    price: 75000,
    modules: [
      { n: 1, title: "Hello!" },
      { n: 2, title: "Where Are You From?" },
      { n: 3, title: "My Family & Friends" },
      { n: 4, title: "Numbers, Time & Dates" },
      { n: 5, title: "My Daily Routine" },
      { n: 6, title: "Jobs & Work" },
      { n: 7, title: "Food & Drinks" },
      { n: 8, title: "My Home" },
      { n: 9, title: "Around Town" },
      { n: 10, title: "Shopping & Prices" },
      { n: 11, title: "Review & Exercises", summary: "All of A1: check what you can do" },
    ],
  },
  { id: "A2", label: "A2", name: "Elementary", price: 65000, modules: [] },
  { id: "B1", label: "B1", name: "Intermediate", price: 75000, modules: [] },
  { id: "B2", label: "B2", name: "Upper-intermediate", price: 65000, modules: [] },
  { id: "C1", label: "C1", name: "Advanced", price: 80000, modules: [] },
  { id: "C2", label: "C2", name: "Proficiency", price: 75000, modules: [] },
  { id: "BE", label: "Business", name: "Business English", price: 125000, modules: [] },
];

export function findPack(id: string): LessonPack | null {
  return LESSON_PACKS.find((pack) => pack.id === id) ?? null;
}

export function isFreeModule(n: number): boolean {
  return n <= FREE_MODULES;
}

/** Ex : 75000 -> "75 000 Ar" */
export function formatAriary(amount: number): string {
  return `${amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} Ar`;
}

/** Où en est l'achat d'un niveau pour ce membre. */
export type PackStatus = "none" | "pending" | "paid" | "refused";
