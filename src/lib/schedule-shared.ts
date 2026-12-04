// L'emploi du temps des cours (page « Réserver » du site misterrindra.mg) : les jours, les formules,
// leur grille d'heures et les règles « libre / occupé ». Mêmes règles que la page du site.
// Utilisable côté serveur et navigateur.

export const DAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"] as const;
export type Day = (typeof DAYS)[number];

/** La journée finit à 20h00 : pas de séance après. */
const CLOSE = 20 * 60;

/** 510 -> "08h30" */
export function fm(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const n = minutes % 60;
  return `${h < 10 ? "0" : ""}${h}h${n < 10 ? "0" : ""}${n}`;
}

/** Toutes les cases d'une formule : de `start`, séances de `len` minutes, toutes les `step` minutes. */
function grid(start: number, len: number, step: number): string[] {
  const out: string[] = [];
  for (let m = start; m + len <= CLOSE; m += step) out.push(`${fm(m)} – ${fm(m + len)}`);
  return out;
}

export type ScheduleFormat = { name: string; grid: string[]; note?: string };

/** Le cours collectif (Group Class) : à heure fixe, toujours ouvert, ces jours-là. */
export const GROUP_TIME = "19h00 – 20h00";
export const GROUP_DAYS: readonly Day[] = ["mercredi", "jeudi", "samedi"];

/**
 * Les formules, comme sur la page du site (le nom est aussi la clé). Toutes commencent à 08h00.
 * À domicile : 30 minutes de déplacement entre deux séances (08h00 – 09h30, puis 10h00 – 11h30…).
 */
export const FORMATS: ScheduleFormat[] = [
  { name: "En ligne", grid: grid(480, 60, 60) },
  {
    name: "À domicile",
    grid: grid(480, 90, 120),
    note: "Cours à domicile : 30 minutes de déplacement sont prévues avant et après chaque séance.",
  },
  { name: "Intensive", grid: grid(480, 120, 120) },
  { name: "Entreprise", grid: grid(480, 150, 150) },
  {
    name: "Group Class",
    grid: [GROUP_TIME],
    note: "Cours collectif en ligne, à heure fixe : mercredi, jeudi et samedi de 19h00 à 20h00. Plusieurs participants par séance.",
  },
  {
    name: "Pack famille ou amis",
    grid: grid(480, 60, 90),
    note: "Cours à domicile pour votre groupe (4 personnes maximum) : 30 minutes de déplacement entre deux séances.",
  },
];

/** Les formules à domicile : 30 minutes de trajet sont prévues autour de la séance. */
const AT_HOME = new Set(["À domicile", "Pack famille ou amis"]);

export const GROUP = "Group Class";
/** Places dans un cours en groupe. */
export const GROUP_CAP = 8;
/** Réservations actives au plus par numéro de téléphone. */
export const MAX_ACTIVE = 2;

export function findFormat(name: string): ScheduleFormat | null {
  return FORMATS.find((f) => f.name === name) ?? null;
}
export function isDay(value: unknown): value is Day {
  return (DAYS as readonly string[]).includes(value as string);
}

/** Une case : la formule (c), le jour (d), l'heure (t), comme sur la page du site. */
export type SlotRef = { c: string; d: string; t: string };

/** "08h30 – 10h00" -> [510, 600] */
export function tm(t: string): [number, number] {
  const m = t.match(/(\d+)h(\d+)\D+(\d+)h(\d+)/);
  if (!m) return [0, 0];
  return [Number(m[1]) * 60 + Number(m[2]), Number(m[3]) * 60 + Number(m[4])];
}

/** Deux séances se chevauchent-elles ? (30 min de trajet autour d'un cours à domicile ; le groupe ne bloque rien) */
export function clash(a: SlotRef, b: SlotRef): boolean {
  if (a.d !== b.d) return false;
  if (a.c === GROUP || b.c === GROUP) return false;
  const gap = a.c !== b.c && (AT_HOME.has(a.c) || AT_HOME.has(b.c)) ? 30 : 0;
  const x = tm(a.t);
  const y = tm(b.t);
  return x[0] - gap < y[1] && y[0] - gap < x[1];
}

/**
 * Le coach ne peut pas être à deux endroits à la fois : deux cases de formules différentes
 * se gênent si elles tombent en même temps le même jour (30 min de trajet autour d'un cours à domicile).
 * Une case ne se gêne pas elle-même.
 */
export function coachClash(a: SlotRef, b: SlotRef): boolean {
  if (a.d !== b.d) return false;
  if (a.c === b.c && a.t === b.t) return false;
  const gap = a.c !== b.c && (AT_HOME.has(a.c) || AT_HOME.has(b.c)) ? 30 : 0;
  const x = tm(a.t);
  const y = tm(b.t);
  return x[0] - gap < y[1] && y[0] - gap < x[1];
}

/**
 * La disponibilité du coach : une seule grille d'heures pour toutes les formules.
 * Une heure ouverte est ouverte partout (En ligne, À domicile, Intensive, Entreprise, Group Class) ;
 * une heure fermée est fermée partout. En base, ces heures ont la formule HOURS.
 */
export const HOURS = "hours";
export const HOUR_GRID = grid(480, 60, 60);

/** Les heures que touche une séance : "08h30 – 10h00" -> ["08h00 – 09h00", "09h00 – 10h00"] */
export function hoursOf(t: string): string[] {
  const [a, b] = tm(t);
  return HOUR_GRID.filter((h) => {
    const [x, y] = tm(h);
    return x < b && a < y;
  });
}

/** La case d'une formule est ouverte si toutes les heures qu'elle touche sont ouvertes ce jour-là. */
export function slotIsOpen(openHours: ReadonlySet<string>, d: string, t: string): boolean {
  const hours = hoursOf(t);
  return hours.length > 0 && hours.every((h) => openHours.has(`${d}|${h}`));
}

/** La case est-elle encore libre, vu les réservations déjà prises ? */
export function isFree(taken: SlotRef[], s: SlotRef): boolean {
  if (s.c === GROUP) return taken.filter((x) => x.c === s.c && x.d === s.d && x.t === s.t).length < GROUP_CAP;
  return !taken.some((x) => clash(s, x));
}

/** La case est-elle l’heure du cours collectif (mercredi, jeudi, samedi 19h00 – 20h00) ? */
export function isGroupSlot(d: string, t: string): boolean {
  return t === GROUP_TIME && (GROUP_DAYS as readonly string[]).includes(d);
}

/** Une case d’une autre formule tombe-t-elle sur le cours collectif (30 min de trajet autour d’un cours à domicile) ? */
export function groupBlocks(c: string, d: string, t: string): boolean {
  if (c === GROUP || !(GROUP_DAYS as readonly string[]).includes(d)) return false;
  return coachClash({ c, d, t }, { c: GROUP, d, t: GROUP_TIME });
}

/**
 * La case d’une formule est-elle ouverte ?
 * Group Class : toujours ouvert à son heure fixe. Les autres : les heures du coach, sauf pendant le cours collectif.
 */
export function formatSlotOpen(openHours: ReadonlySet<string>, c: string, d: string, t: string): boolean {
  if (c === GROUP) return isGroupSlot(d, t);
  return slotIsOpen(openHours, d, t) && !groupBlocks(c, d, t);
}
