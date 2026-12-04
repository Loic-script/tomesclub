import "server-only";
import { randomInt } from "node:crypto";
import { notifyAdmin } from "@/lib/admin-notifications";
import { prisma } from "@/lib/prisma";
import {
  DAYS,
  FORMATS,
  GROUP_CAP,
  HOUR_GRID,
  HOURS,
  MAX_ACTIVE,
  findFormat,
  isDay,
  isFree,
  formatSlotOpen,
  type SlotRef,
} from "@/lib/schedule-shared";

// L'emploi du temps de la page « Réserver » du site : ce que la page demande (créneaux, réserver,
// déplacer, annuler, factures) et ce que l'admin gère (coachs, créneaux ouverts, réservations).

export const DEFAULT_COACH = "rindra";

const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "").slice(0, 20);
const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** Une case reçue de la page : formule, jour et heure connus, sinon null. */
function slotOf(v: unknown): SlotRef | null {
  const o = (v ?? {}) as { c?: unknown; d?: unknown; t?: unknown };
  const f = findFormat(String(o.c ?? ""));
  if (!f || !isDay(o.d) || !f.grid.includes(String(o.t ?? ""))) return null;
  return { c: f.name, d: String(o.d), t: String(o.t) };
}

async function coachOrDefault(coachId: unknown) {
  const id = clean(coachId, 40) || DEFAULT_COACH;
  return prisma.coach.findFirst({ where: { id, active: true }, select: { id: true, name: true } });
}

/** Les réservations actives d'un coach, comme des cases {c, d, t}. */
async function takenOf(coachId: string): Promise<SlotRef[]> {
  const rows = await prisma.slotBooking.findMany({ where: { coachId, status: "active" }, select: { format: true, day: true, time: true } });
  return rows.map((r) => ({ c: r.format, d: r.day, t: r.time }));
}

type Db = Pick<typeof prisma, "scheduleSlot">;

/** Les heures ouvertes d'un coach, comme "lundi|08h00 – 09h00". */
async function openHoursSet(coachId: string, db: Db = prisma): Promise<Set<string>> {
  const rows = await db.scheduleSlot.findMany({ where: { coachId, format: HOURS }, select: { day: true, time: true } });
  return new Set(rows.map((r) => `${r.day}|${r.time}`));
}

/* ---------- Ce que la page du site demande ---------- */

/** Les créneaux : ceux qui sont ouverts, et ceux déjà pris. */
export async function publicSchedule(coachId: unknown) {
  const coach = await coachOrDefault(coachId);
  if (!coach) return { ok: false as const, error: "Coach introuvable." };
  const [hours, taken] = await Promise.all([openHoursSet(coach.id), takenOf(coach.id)]);
  // Chaque formule : ses cases dont toutes les heures sont ouvertes
  const open: Record<string, Record<string, string[]>> = {};
  for (const f of FORMATS) {
    open[f.name] = {};
    for (const d of DAYS) {
      const times = f.grid.filter((t) => formatSlotOpen(hours, f.name, d, t));
      if (times.length) open[f.name][d] = times;
    }
  }
  return { ok: true as const, coach, open, taken, cap: GROUP_CAP };
}

/** Mes réservations actives (il faut le code d'une réservation ET le numéro). */
export async function myBookings(code: unknown, phone: unknown) {
  const c = clean(code, 8).toUpperCase();
  const p = digits(phone);
  const found = c && p ? await prisma.slotBooking.findFirst({ where: { code: c, phone: p }, select: { id: true } }) : null;
  if (!found) return { ok: false as const, error: "Code ou numéro incorrect." };
  const rows = await prisma.slotBooking.findMany({ where: { phone: p, status: "active" }, orderBy: { createdAt: "asc" } });
  return { ok: true as const, bookings: rows.map((r) => ({ c: r.format, d: r.day, t: r.time, code: r.code })) };
}

const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newCode(): string {
  let s = "";
  for (let i = 0; i < 6; i++) s += CODE_LETTERS[randomInt(CODE_LETTERS.length)];
  return s;
}

/** Réserver une ou deux cases. */
export async function bookSlots(input: {
  coach?: unknown;
  name?: unknown;
  phone?: unknown;
  email?: unknown;
  slots?: unknown;
  counts?: unknown;
  invoiceNo?: unknown;
}) {
  const coach = await coachOrDefault(input.coach);
  if (!coach) return { ok: false as const, error: "Coach introuvable." };
  const name = clean(input.name, 80);
  const phone = digits(input.phone);
  const email = clean(input.email, 120) || null;
  if (!name || phone.length < 8) return { ok: false as const, error: "Indiquez votre nom et votre numéro WhatsApp." };
  const wanted = Array.isArray(input.slots) ? input.slots.slice(0, MAX_ACTIVE).map(slotOf) : [];
  if (!wanted.length || wanted.some((s) => s === null)) return { ok: false as const, error: "Créneau inconnu." };
  const counts = Array.isArray(input.counts) ? input.counts : [];

  const result = await prisma.$transaction(async (tx) => {
    const active = await tx.slotBooking.count({ where: { phone, status: "active" } });
    if (active + wanted.length > MAX_ACTIVE) return { error: `Maximum ${MAX_ACTIVE} réservations actives par numéro.` };
    const taken = (await tx.slotBooking.findMany({ where: { coachId: coach.id, status: "active" }, select: { format: true, day: true, time: true } })).map(
      (r) => ({ c: r.format, d: r.day, t: r.time }),
    );
    const hours = await openHoursSet(coach.id, tx);
    const made = [];
    for (let i = 0; i < wanted.length; i++) {
      const s = wanted[i]!;
      if (!formatSlotOpen(hours, s.c, s.d, s.t) || !isFree(taken, s)) return { error: `Le créneau ${s.c} du ${s.d} (${s.t}) n'est plus disponible.` };
      let code = newCode();
      while (await tx.slotBooking.findUnique({ where: { code }, select: { id: true } })) code = newCode();
      const n = Math.max(1, Math.min(60, Math.round(Number(counts[i]) || 1)));
      await tx.slotBooking.create({
        data: { code, coachId: coach.id, format: s.c, day: s.d, time: s.t, name, phone, email, sessions: n, invoiceNo: clean(input.invoiceNo, 30) || null },
      });
      taken.push(s);
      made.push({ ...s, code });
    }
    return { made };
  });
  if ("error" in result) return { ok: false as const, error: result.error };

  await notifyAdmin({
    kind: "booking",
    title: `New booking · ${coach.name}`,
    body: `${name} · ${result.made.map((b) => `${b.c} ${b.d} ${b.t}`).join(" ; ")}`,
    link: "/admin/schedule",
  });
  return { ok: true as const, bookings: result.made };
}

/** Déplacer une réservation vers une autre case (même coach). */
export async function moveBooking(input: { code?: unknown; phone?: unknown; slot?: unknown; count?: unknown; email?: unknown }) {
  const code = clean(input.code, 8).toUpperCase();
  const phone = digits(input.phone);
  const s = slotOf(input.slot);
  if (!s) return { ok: false as const, error: "Créneau inconnu." };
  const booking = await prisma.slotBooking.findFirst({ where: { code, phone, status: "active" } });
  if (!booking) return { ok: false as const, error: "Réservation introuvable." };
  const [hours, taken] = await Promise.all([openHoursSet(booking.coachId), takenOf(booking.coachId)]);
  const others = taken.filter((x) => !(x.c === booking.format && x.d === booking.day && x.t === booking.time));
  if (!formatSlotOpen(hours, s.c, s.d, s.t) || !isFree(others, s)) return { ok: false as const, error: "Ce créneau n'est plus disponible." };
  const n = Math.max(1, Math.min(60, Math.round(Number(input.count) || booking.sessions)));
  await prisma.slotBooking.update({
    where: { id: booking.id },
    data: { format: s.c, day: s.d, time: s.t, sessions: n, email: clean(input.email, 120) || booking.email },
  });
  await notifyAdmin({ kind: "booking", title: `Booking moved · ${booking.name}`, body: `${booking.code} → ${s.c} ${s.d} ${s.t}`, link: "/admin/schedule" });
  return { ok: true as const };
}

/** Le client annule sa réservation (code + numéro). */
export async function cancelBooking(input: { code?: unknown; phone?: unknown }) {
  const code = clean(input.code, 8).toUpperCase();
  const phone = digits(input.phone);
  const booking = await prisma.slotBooking.findFirst({ where: { code, phone, status: "active" } });
  if (!booking) return { ok: false as const, error: "Réservation introuvable." };
  await prisma.slotBooking.update({ where: { id: booking.id }, data: { status: "cancelled", cancelledAt: new Date() } });
  await notifyAdmin({ kind: "booking", title: `Booking cancelled · ${booking.name}`, body: `${booking.code} · ${booking.format} ${booking.day} ${booking.time}`, link: "/admin/schedule" });
  return { ok: true as const };
}

/** La page enregistre la facture pro forma qu'elle vient de créer. */
export async function saveInvoice(input: Record<string, unknown>) {
  const no = clean(input.no, 30);
  if (!/^PF-\d{8}-\d{4}$/.test(no)) return { ok: false as const, error: "Numéro de facture invalide." };
  const data = {
    coachId: clean(input.coach, 40) || DEFAULT_COACH,
    name: clean(input.name, 80) || "?",
    phone: digits(input.phone),
    format: clean(input.format, 40),
    label: clean(input.label, 200),
    quantity: Math.max(1, Math.min(60, Math.round(Number(input.quantity) || 1))),
    total: Math.max(0, Math.round(Number(input.total) || 0)),
    deposit: Math.max(0, Math.round(Number(input.deposit) || 0)),
    slots: clean(input.slots, 300) || null,
  };
  await prisma.proformaInvoice.upsert({ where: { no }, create: { no, ...data }, update: data });
  return { ok: true as const };
}

/* ---------- Ce que l'admin gère ---------- */

export async function listCoaches() {
  return prisma.coach.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, active: true } });
}

/** Un nouveau coach : son identifiant vient de son nom (ex : « Coach Mialy » -> coach-mialy). */
export async function createCoach(name: string): Promise<string | null> {
  const n = clean(name, 60);
  if (n.length < 2) return null;
  const base =
    n
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 30) || "coach";
  let id = base;
  for (let i = 2; await prisma.coach.findUnique({ where: { id }, select: { id: true } }); i++) id = `${base}-${i}`;
  await prisma.coach.create({ data: { id, name: n } });
  return id;
}

export async function updateCoach(id: string, data: { name?: string; active?: boolean }) {
  const name = data.name === undefined ? undefined : clean(data.name, 60);
  await prisma.coach.update({ where: { id }, data: { ...(name ? { name } : {}), ...(data.active === undefined ? {} : { active: data.active }) } });
}

/**
 * Ouvrir (true) ou fermer (false) des heures du coach, un jour donné. Elles comptent pour toutes les formules :
 * ouvertes, elles sont ouvertes partout ; fermées, elles sont fermées partout.
 * Fermer une heure ne supprime pas une réservation déjà faite : elle bloque seulement les nouvelles.
 */
export async function setHoursOpen(coachId: string, day: string, times: string[], open: boolean): Promise<void> {
  const hours = times.filter((t) => HOUR_GRID.includes(t));
  if (!isDay(day) || !hours.length) return;
  await prisma.scheduleSlot.deleteMany({ where: { coachId, format: HOURS, day, time: { in: hours } } });
  if (open) await prisma.scheduleSlot.createMany({ data: hours.map((time) => ({ coachId, format: HOURS, day, time })) });
}

/** Ouvrir ou fermer toute une journée (open = true / false), d'un coup. */
export async function setDayOpen(coachId: string, day: string, open: boolean): Promise<void> {
  if (!isDay(day)) return;
  await prisma.scheduleSlot.deleteMany({ where: { coachId, format: HOURS, day } });
  if (open) await prisma.scheduleSlot.createMany({ data: HOUR_GRID.map((time) => ({ coachId, format: HOURS, day, time })) });
}

export type AdminBooking = {
  id: string;
  code: string;
  coachId: string;
  coachName: string;
  format: string;
  day: string;
  time: string;
  name: string;
  phone: string;
  email: string | null;
  sessions: number;
  invoiceNo: string | null;
  status: string;
  createdAt: string;
  cancelledAt: string | null;
};

/** Les réservations (les actives d'abord, puis les dernières annulées). */
export async function listBookings(coachId: string | null): Promise<AdminBooking[]> {
  const rows = await prisma.slotBooking.findMany({
    where: coachId ? { coachId } : {},
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 300,
    include: { coach: { select: { name: true } } },
  });
  const dayIndex = (d: string) => (DAYS as readonly string[]).indexOf(d);
  return rows
    .map((r) => ({
      id: r.id,
      code: r.code,
      coachId: r.coachId,
      coachName: r.coach.name,
      format: r.format,
      day: r.day,
      time: r.time,
      name: r.name,
      phone: r.phone,
      email: r.email,
      sessions: r.sessions,
      invoiceNo: r.invoiceNo,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      cancelledAt: r.cancelledAt?.toISOString() ?? null,
    }))
    .sort((a, b) => (a.status === b.status ? (a.status === "active" ? dayIndex(a.day) - dayIndex(b.day) || a.time.localeCompare(b.time) : 0) : a.status === "active" ? -1 : 1));
}

/** L'admin annule une réservation : la case redevient libre. */
export async function adminCancelBooking(id: string) {
  await prisma.slotBooking.updateMany({ where: { id, status: "active" }, data: { status: "cancelled", cancelledAt: new Date() } });
}

export type AdminInvoice = {
  no: string;
  coachId: string | null;
  name: string;
  phone: string;
  format: string;
  label: string;
  quantity: number;
  total: number;
  deposit: number;
  slots: string | null;
  createdAt: string;
  /** Les codes des réservations faites avec cette facture */
  bookings: string[];
};

export async function listInvoices(): Promise<AdminInvoice[]> {
  const rows = await prisma.proformaInvoice.findMany({ orderBy: { createdAt: "desc" }, take: 300 });
  const linked = await prisma.slotBooking.findMany({
    where: { invoiceNo: { in: rows.map((r) => r.no) } },
    select: { invoiceNo: true, code: true },
  });
  return rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
    bookings: linked.filter((b) => b.invoiceNo === r.no).map((b) => b.code),
  }));
}

/** Les heures ouvertes d'un coach (pour la grille de l'admin), comme "lundi|08h00 – 09h00". */
export async function openHoursOf(coachId: string): Promise<string[]> {
  return [...(await openHoursSet(coachId))];
}
