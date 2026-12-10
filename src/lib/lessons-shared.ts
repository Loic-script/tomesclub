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
  { id: "A2", label: "A2", name: "Elementary", price: 65000, modules: [
      { n: 1, title: "Last Weekend", summary: "I can tell what I did last weekend." },
      { n: 2, title: "Plans & Invitations", summary: "I can make plans and invite people." },
      { n: 3, title: "Comparing Things", summary: "I can compare things, places and people." },
      { n: 4, title: "Eating Out", summary: "I can order a meal and handle a restaurant situation." },
      { n: 5, title: "Health & Advice", summary: "I can describe symptoms and give advice." },
      { n: 6, title: "Travel & Transport", summary: "I can buy tickets and plan a journey." },
      { n: 7, title: "Rules & Obligations", summary: "I can understand and explain rules." },
      { n: 8, title: "Life Experiences", summary: "I can talk about things I have done." },
      { n: 9, title: "Telling a Story", summary: "I can tell a short story about the past." },
      { n: 10, title: "Bookings & Appointments", summary: "I can make polite requests." },
      { n: 11, title: "Review & Exercises", summary: "I can use everything I learned in A2." },
    ],
  },
  { id: "B1", label: "B1", name: "Intermediate", price: 75000, modules: [
      { n: 1, title: "My Life & Career", summary: "I can talk about my background, my studies and my work." },
      { n: 2, title: "Habits & Change", summary: "I can compare my past and my present." },
      { n: 3, title: "Predictions & Plans", summary: "I can talk about the future: plans, predictions and possibilities." },
      { n: 4, title: "Giving Opinions", summary: "I can give my opinion and agree or disagree politely." },
      { n: 5, title: "Solving Everyday Problems", summary: "I can complain politely and negotiate a solution." },
      { n: 6, title: "Travel Stories", summary: "I can tell a story about a trip clearly." },
      { n: 7, title: "Technology & Society", summary: "I can discuss technology in daily life." },
      { n: 8, title: "Health & Lifestyle", summary: "I can discuss habits and give advice." },
      { n: 9, title: "What If…?", summary: "I can discuss hypothetical situations." },
      { n: 10, title: "Reporting Conversations", summary: "I can report what people said." },
      { n: 11, title: "Review & Exercises", summary: "I can review Modules 1 to 10 and test myself." },
    ],
  },
  { id: "B2", label: "B2", name: "Upper-intermediate", price: 65000, modules: [
      { n: 1, title: "Debating Social Issues", summary: "I can argue a position and respond to other views." },
      { n: 2, title: "Careers & Ambitions", summary: "I can discuss career paths and future goals." },
      { n: 3, title: "Media & News", summary: "I can evaluate information from the media." },
      { n: 4, title: "Regrets & Alternatives", summary: "I can talk about regrets and imagine different pasts." },
      { n: 5, title: "Environment", summary: "I can discuss environmental causes and solutions." },
      { n: 6, title: "Education & Learning", summary: "I can compare education systems and learning methods." },
      { n: 7, title: "Culture & Identity", summary: "I can explain cultural differences." },
      { n: 8, title: "Money & Consumption", summary: "I can discuss money, spending and the economy." },
      { n: 9, title: "Science & Innovation", summary: "I can explain how things work and discuss innovation." },
      { n: 10, title: "Persuasion & Disagreement", summary: "I can persuade others and disagree constructively." },
      { n: 11, title: "Review & Exercises", summary: "I can discuss complex topics and defend my ideas." },
    ],
  },
  { id: "C1", label: "C1", name: "Advanced", price: 80000, modules: [
      { n: 1, title: "Complex Arguments", summary: "I can build a layered argument." },
      { n: 2, title: "Idioms & Fluency", summary: "I can sound natural and idiomatic." },
      { n: 3, title: "Law, Politics & Society", summary: "I can discuss institutions with precision." },
      { n: 4, title: "Storytelling", summary: "I can tell engaging anecdotes." },
      { n: 5, title: "Rhetoric & Persuasion", summary: "I can influence an audience." },
      { n: 6, title: "Psychology & Relationships", summary: "I can analyse behaviour and feelings." },
      { n: 7, title: "Arts & Media Analysis", summary: "I can critique a work with balance and precision." },
      { n: 8, title: "Global Challenges", summary: "I can discuss complex issues clearly and formally." },
      { n: 9, title: "Register & Humor", summary: "I can shift my tone and style to suit the situation." },
      { n: 10, title: "Seminar Skills", summary: "I can lead an academic discussion." },
      { n: 11, title: "Review & Exercises", summary: "I can use everything I learned in C1." },
    ],
  },
  { id: "C2", label: "C2", name: "Proficiency", price: 75000, modules: [
      { n: 1, title: "Precision & Nuance", summary: "I can choose the exact word." },
      { n: 2, title: "Public Speaking", summary: "I can speak with authority." },
      { n: 3, title: "Cultural References", summary: "I can understand allusion." },
      { n: 4, title: "Abstract Discussion", summary: "I can explore abstract ideas in depth." },
      { n: 5, title: "Diplomacy & Tact", summary: "I can handle sensitive topics with tact." },
      { n: 6, title: "Wit & Wordplay", summary: "I can use humour naturally." },
      { n: 7, title: "World Englishes", summary: "I can recognise British, American and Australian English." },
      { n: 8, title: "Synthesizing Information", summary: "I can summarise complex information concisely." },
      { n: 9, title: "Mediation & Chairing", summary: "I can manage difficult discussions." },
      { n: 10, title: "The Art of Narration", summary: "I can tell a story with style." },
      { n: 11, title: "Review & Exercises", summary: "I can review Modules 1 to 10 and test myself." },
    ],
  },
  { id: "BE", label: "Business", name: "Business English", price: 125000, modules: [
      { n: 1, title: "Networking & Small Talk", summary: "I can start professional conversations." },
      { n: 2, title: "Introducing a Business", summary: "I can present my company clearly." },
      { n: 3, title: "Phone Calls & Voicemail", summary: "I can handle phone calls and leave clear voicemail messages." },
      { n: 4, title: "Professional Emails", summary: "I can write clear, polite professional emails." },
      { n: 5, title: "Scheduling & Appointments", summary: "I can arrange, change and confirm meetings and appointments." },
      { n: 6, title: "Customer Service", summary: "I can listen to customers, apologise and offer a clear solution." },
      { n: 7, title: "Presenting an Idea", summary: "I can propose an idea and explain it clearly." },
      { n: 8, title: "Giving Feedback", summary: "I can give constructive feedback that is clear, kind and useful." },
      { n: 9, title: "Running a Meeting", summary: "I can open, lead and close a short team meeting." },
      { n: 10, title: "Project Update", summary: "I can report progress, problems and next steps on a project." },
      { n: 11, title: "Professional Pitch", summary: "I can pitch an idea persuasively and handle tough questions." },
      { n: 12, title: "Negotiating a Deal", summary: "I can negotiate terms, make offers and reach a fair agreement." },
      { n: 13, title: "Handling Objections", summary: "I can listen to concerns, answer them calmly and keep the client’s trust." },
      { n: 14, title: "Closing the Deal", summary: "I can summarise agreed terms, confirm details and close a deal professionally." },
      { n: 15, title: "Agreeing & Disagreeing", summary: "I can agree, disagree politely and keep a meeting discussion on track." },
      { n: 16, title: "Delegating Tasks", summary: "I can assign work clearly, set deadlines and check understanding." },
      { n: 17, title: "Handling Complaints", summary: "I can calm an unhappy customer, apologise and solve the problem." },
      { n: 18, title: "Presenting Data & Reports", summary: "I can explain figures and trends clearly in a presentation." },
      { n: 19, title: "Managing Deadlines & Risks", summary: "I can discuss delays, risks and solutions with confidence." },
      { n: 20, title: "Partnership Management", summary: "I can build and strengthen long-term business relationships." },
      { n: 21, title: "Leadership Communication", summary: "I can motivate and align a team." },
      { n: 22, title: "Persuasive Presentations", summary: "I can present to executives." },
      { n: 23, title: "Strategic Negotiation", summary: "I can negotiate complex multi-party deals." },
      { n: 24, title: "Difficult Conversations", summary: "I can handle conflict and bad news." },
      { n: 25, title: "Investor & Stakeholder Pitch", summary: "I can defend a proposal." },
      { n: 26, title: "Cross-Cultural Business", summary: "I can adapt to different cultural norms at work." },
      { n: 27, title: "Crisis Communication", summary: "I can communicate clearly and calmly under pressure." },
      { n: 28, title: "Chairing Complex Meetings", summary: "I can manage debate and decisions." },
      { n: 29, title: "Business Idioms in Action", summary: "I can use idiomatic professional language." },
      { n: 30, title: "Executive Presence", summary: "I can sound authoritative and clear." },
    ],
  },
];

/**
 * Les niveaux ouverts selon l'abonnement (tableau des abonnements) :
 *  - Member : aucun ; Class Member : son niveau et le suivant (B1 : B1 et B2) + Business English ;
 *  - Pro Member : tous les niveaux. Un niveau déjà payé reste ouvert.
 * Les leçons sont gratuites : l'abonnement suffit (plus de paiement par niveau).
 */
const LEVEL_ORDER: PackId[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
export function packsForPlan(plan: "class" | "pro" | null, myLevel: string): PackId[] {
  if (plan === "pro") return [...LEVEL_ORDER, "BE"];
  if (plan !== "class") return [];
  const at = LEVEL_ORDER.indexOf(myLevel as PackId);
  const levels = at < 0 ? [] : LEVEL_ORDER.slice(at, at + 2);
  return [...levels, "BE"];
}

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
