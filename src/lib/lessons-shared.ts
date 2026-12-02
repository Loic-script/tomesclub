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
      { n: 1, title: "Hello!", summary: "I can greet people and introduce myself." },
      { n: 2, title: "Where Are You From?", summary: "I can say where I come from." },
      { n: 3, title: "My Family & Friends", summary: "I can talk about my family and friends." },
      { n: 4, title: "Numbers, Time & Dates", summary: "I can say the time, the date and numbers." },
      { n: 5, title: "My Daily Routine", summary: "I can describe my daily routine." },
      { n: 6, title: "Jobs & Work", summary: "I can say what my job is." },
      { n: 7, title: "Food & Drinks", summary: "I can order food and drinks in a café." },
      { n: 8, title: "My Home", summary: "I can describe my home." },
      { n: 9, title: "Around Town", summary: "I can ask for and give directions." },
      { n: 10, title: "Shopping & Prices", summary: "I can ask how much things cost." },
      { n: 11, title: "Review & Exercises", summary: "I can check everything I learned in A1." },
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
