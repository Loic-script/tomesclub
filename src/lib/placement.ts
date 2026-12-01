import "server-only";
import { prisma } from "@/lib/prisma";
import {
  LEVELS,
  type Level,
  type PlacementAnswers,
  type PlacementOutcome,
  type PublicSection,
  type SectionKind,
} from "@/lib/placement-shared";

// Le test de niveau d'anglais (A1 à C2 + Business English) : les questions avec leurs bonnes
// réponses (elles restent sur le serveur), la note de chaque partie, et l'enregistrement.

/** Une question : la phrase, les choix, l'index de la bonne réponse, et le texte à lire ou à écouter. */
type Question = [prompt: string, options: string[], answer: number, passage?: string];
type Section = { name: string; minutes: number; kind: SectionKind; business?: boolean; questions?: Question[]; task?: string };

const SECTIONS: Section[] = [
  {
    name: "Grammar",
    minutes: 15,
    kind: "mc",
    questions: [
      ["She ___ a teacher.", ["am", "is", "are"], 1],
      ["Yesterday we ___ to the market.", ["go", "went", "goes"], 1],
      ["If it rains, we ___ at home.", ["stay", "will stay", "would stay"], 1],
      ["I wish I ___ more time last year.", ["had", "have had", "had had"], 2],
      ["Not only ___ late, but he also forgot the documents.", ["he was", "was he", "he is"], 1],
      ["Had the committee been consulted, the outcome ___ different.", ["would be", "would have been", "will be"], 1],
    ],
  },
  {
    name: "Vocabulary",
    minutes: 15,
    kind: "mc",
    questions: [
      ["A person who teaches students is a ___.", ["doctor", "teacher", "driver"], 1],
      ["I need to ___ a ticket for the train.", ["buy", "wear", "cook"], 0],
      ["The meeting was ___ because the manager was ill.", ["cancelled", "carried", "borrowed"], 0],
      ["She is very ___; she never gives up.", ["reluctant", "determined", "fragile"], 1],
      ["His argument was ___: it left no room for doubt.", ["flimsy", "compelling", "trivial"], 1],
      ["The minister’s remarks were deliberately ___, allowing several interpretations.", ["equivocal", "candid", "blunt"], 0],
    ],
  },
  {
    name: "Reading",
    minutes: 15,
    kind: "read",
    questions: [
      ["When does Tom play football?", ["Sunday", "Saturday", "Monday"], 1, "Tom is 12. He likes football. He plays on Saturday."],
      ["When does the shop close on Wednesday?", ["At 9 a.m.", "At 1 p.m.", "It is closed"], 1, "The shop opens at 9 a.m. but closes early on Wednesdays, at 1 p.m."],
      ["What is a problem of remote work?", ["Long commutes", "Feeling isolated", "Lower salary"], 1, "Remote work saves commuting time, but many employees say they feel isolated and miss informal chats with colleagues."],
      ["What was the critics’ main concern?", ["The design", "Data collection", "The price"], 1, "Although the new app was praised for its design, critics argued that it collected far more personal data than necessary."],
      ["What does the report suggest about the regulators?", ["They are fully cleared", "They are not directly blamed, but not cleared", "They are clearly guilty"], 1, "The report stops short of blaming the regulators, yet its findings hardly vindicate them."],
      ["What does the writer claim?", ["The style is only decoration", "The style mirrors the theme", "The style is hard to read"], 1, "Far from being a mere stylistic quirk, the author’s elliptical syntax enacts the fragmentation the novel describes."],
    ],
  },
  {
    name: "Writing",
    minutes: 20,
    kind: "write",
    task: "Write an email (60–100 words) to a client. Apologise for a delayed delivery and propose a solution.",
  },
  {
    name: "Listening",
    minutes: 15,
    kind: "listen",
    questions: [
      ["Where is Anna from?", ["Italy", "Spain", "France"], 1, "Hello. My name is Anna. I am from Spain."],
      ["What time does the train leave?", ["4:30", "4:15", "6:30"], 0, "The train to Lyon leaves at half past four from platform six."],
      ["Why did the speaker send a message?", ["No time", "The phone battery died", "Forgot the number"], 1, "I was going to call you, but my phone battery died, so I sent a message instead."],
      ["What happens if the contract is late?", ["They can start next month", "They cannot start next month", "They cancel the contract"], 1, "Unless we receive the signed contract by Friday, we won’t be able to start the project next month."],
      ["What does the speaker say about sales?", ["They recovered strongly", "They recovered very little", "They fell to a record low"], 1, "The figures were hardly encouraging; sales had barely recovered from the previous quarter’s slump."],
      ["What is the speaker’s point?", ["The merger was certain from the start", "The outcome was uncertain until the end", "The vote was cancelled"], 1, "She’d have you believe the merger was a foregone conclusion, but in truth it hung in the balance until the final vote."],
    ],
  },
  {
    name: "Speaking",
    minutes: 15,
    kind: "speak",
    task: "Speak for about 60 seconds: describe your job or studies, a recent challenge, and how you dealt with it.",
  },
  {
    name: "Functional English",
    minutes: 10,
    kind: "mc",
    questions: [
      ["Someone says: “How are you?” Best reply:", ["I’m fine, thanks. And you?", "I am twenty.", "Yes, please."], 0],
      ["You want someone to repeat. You say:", ["Again!", "Sorry, could you say that again?", "What you say?"], 1],
      ["A colleague asks for help but you are busy. Best polite reply:", ["No. I’m busy.", "I’d love to, but I’m tied up right now. Can I help you later?", "Not my problem."], 1],
      ["You disagree with a proposal in a meeting. Most diplomatic:", ["That’s wrong.", "I see your point, but I’m not sure that would work.", "You don’t understand."], 1],
      ["You must turn down a client’s request without damaging the relationship:", ["We can’t do that.", "Unfortunately, that falls outside our scope at present, but we’d be glad to explore alternatives.", "Ask someone else."], 1],
      ["Which phrase best softens a criticism of a report?", ["This is poor.", "It might benefit from a little more rigour in places.", "You made mistakes."], 1],
    ],
  },
  {
    name: "Business English",
    minutes: 20,
    kind: "mc",
    business: true,
    questions: [
      ["A “meeting” is a time when people ___.", ["talk together at work", "sleep", "travel"], 0],
      ["Please ___ me the report by email.", ["send", "eat", "wear"], 0],
      ["“Deadline” means ___.", ["the final time to finish something", "a type of contract", "a salary"], 0],
      ["Could you ___ me up to speed on the project?", ["bring", "take", "put"], 0],
      ["The company decided to ___ its operations to cut costs.", ["streamline", "stream", "strain"], 0],
      ["The merger is subject to due ___ and regulatory approval.", ["diligence", "attention", "patience"], 0],
    ],
  },
];

/** Les parties du test, sans les bonnes réponses (pour le navigateur). */
export function publicSections(): PublicSection[] {
  return SECTIONS.map((s) => ({
    name: s.name,
    minutes: s.minutes,
    kind: s.kind,
    business: s.business,
    task: s.task,
    questions: s.questions?.map(([prompt, options, , passage]) => ({ prompt, options, passage })),
  }));
}

/**
 * Le niveau d'une partie à choix : les questions vont de A1 à C2 ; le niveau est la plus
 * difficile réussie, en s'arrêtant à la deuxième erreur. null = aucune réponse.
 */
function levelFromChoices(right: (boolean | undefined)[]): number | null {
  if (!right.some((x) => x !== undefined)) return null;
  let level = -1;
  let misses = 0;
  for (let k = 0; k < 6; k++) {
    if (right[k]) level = k;
    else if (++misses > 1) break;
  }
  return Math.max(level, 0);
}

/** Le niveau d'un texte (écrit ou oral) : longueur, variété des mots, mots de liaison. null = trop court. */
function levelFromText(text: string, target: number): number | null {
  const t = text.trim();
  const words = t ? (t.toLowerCase().match(/[a-z’']+/g) ?? []) : [];
  if (words.length < 3) return null;
  const unique = new Set(words).size;
  const long = words.filter((w) => w.length >= 8).length;
  const simple = (t.match(/\b(and|but|because|so|when|if|then)\b/gi) ?? []).length;
  const advanced = (
    t.match(/\b(however|although|whereas|moreover|nevertheless|despite|which|would|could|unfortunately|therefore|regarding|furthermore)\b/gi) ?? []
  ).length;
  const points =
    (Math.min(words.length, target) / target) * 40 +
    (Math.min(unique, target * 0.6) / (target * 0.6)) * 20 +
    Math.min(long, 10) * 1.2 +
    Math.min(simple, 8) * 1.5 +
    Math.min(advanced, 8) * 3;
  return [10, 28, 48, 68, 88].filter((x) => points >= x).length;
}

/** Note le test (sur le serveur) et donne le niveau général, le niveau Business English et chaque partie. */
export function scorePlacement(answers: PlacementAnswers): Omit<PlacementOutcome, "createdAt"> {
  const sections = SECTIONS.map((s, n) => {
    let level: number | null;
    if (s.kind === "write") level = levelFromText(String(answers.texts?.[n] ?? "").slice(0, 5000), 80);
    else if (s.kind === "speak") level = levelFromText(String(answers.texts?.[n] ?? "").slice(0, 5000), 100);
    else {
      const picks = answers.picks?.[n] ?? [];
      const right = (s.questions ?? []).map((q, j) => {
        const pick = picks[j];
        return typeof pick === "number" ? pick === q[2] : undefined;
      });
      level = levelFromChoices(right);
    }
    return { name: s.name, level: level === null ? null : LEVELS[level], business: !!s.business };
  });
  const general = sections.filter((s) => !s.business && s.level !== null);
  const average = general.length
    ? Math.round(general.reduce((sum, s) => sum + LEVELS.indexOf(s.level as Level), 0) / general.length)
    : 0;
  const business = sections.find((s) => s.business)?.level ?? null;
  return { level: LEVELS[average], business, sections };
}

/** Note et enregistre un test passé par le membre. */
export async function savePlacement(userId: string, answers: PlacementAnswers): Promise<PlacementOutcome> {
  const result = scorePlacement(answers);
  const writeIndex = SECTIONS.findIndex((s) => s.kind === "write");
  const speakIndex = SECTIONS.findIndex((s) => s.kind === "speak");
  const text = (i: number) => String(answers.texts?.[i] ?? "").trim().slice(0, 5000) || null;
  const row = await prisma.placementTest.create({
    data: {
      userId,
      level: result.level,
      business: result.business,
      sections: result.sections,
      writing: text(writeIndex),
      speaking: text(speakIndex),
    },
    select: { createdAt: true },
  });
  return { ...result, createdAt: row.createdAt.toISOString() };
}

/** Le dernier test du membre (son niveau actuel), ou null s'il ne l'a jamais passé. */
export async function latestPlacement(userId: string): Promise<PlacementOutcome | null> {
  const row = await prisma.placementTest.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { level: true, business: true, sections: true, createdAt: true },
  });
  if (!row) return null;
  const isLevel = (x: unknown): x is Level => typeof x === "string" && (LEVELS as readonly string[]).includes(x);
  const sections = Array.isArray(row.sections)
    ? (row.sections as { name?: unknown; level?: unknown; business?: unknown }[]).map((s) => ({
        name: String(s?.name ?? ""),
        level: isLevel(s?.level) ? s.level : null,
        business: !!s?.business,
      }))
    : [];
  return {
    level: isLevel(row.level) ? row.level : "A1",
    business: isLevel(row.business) ? row.business : null,
    sections,
    createdAt: row.createdAt.toISOString(),
  };
}
