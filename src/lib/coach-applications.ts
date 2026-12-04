import "server-only";
import { randomUUID } from "node:crypto";
import { appendFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { cleanFileName, safeExtension, storageRoot } from "@/lib/activity-files";

// Les candidatures des coachs d'anglais (page « Nos English Coach » du site misterrindra.mg).
// 1. « Suivant » : le site envoie le certificat (PDF), la photo et la vidéo, par morceaux.
// 2. Page des créneaux : le site envoie les informations et les créneaux.
//    On fait une fiche PDF (informations + créneaux) et on envoie le tout par e-mail à Rindra.
// Les fichiers restent sur le disque 90 jours (la vidéo trop lourde pour l'e-mail est donnée par lien).

const MB = 1024 * 1024;

const KINDS = {
  diplome: { max: 5 * MB, ok: (type: string, name: string) => type === "application/pdf" || /\.pdf$/i.test(name) },
  photo: { max: 20 * MB, ok: (type: string, name: string) => /^image\/(jpeg|png)$/.test(type) || /\.(jpe?g|png)$/i.test(name) },
  video: {
    max: 100 * MB,
    ok: (type: string, name: string) => type.startsWith("video/") || /\.(mp4|mov|m4v|webm|avi|mkv|3gp)$/i.test(name),
  },
} as const;
type Kind = keyof typeof KINDS;

/** Taille maximum d'un morceau envoyé (sous la limite de 10 Mo du proxy de Next.js). */
export const CHUNK_MAX = 9 * MB;
/** Ce qui peut partir en pièces jointes (Gmail : 25 Mo par e-mail, pièces jointes encodées comprises). */
const MAIL_BUDGET = 17 * MB;
/** Les dossiers sont gardés 90 jours ; ceux jamais envoyés, 2 jours. */
const KEEP_DAYS = 90;
const KEEP_UNSENT_DAYS = 2;

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

type StoredFile = { name: string; type: string; ext: string; size: number };
type Meta = { createdAt: string; files: Partial<Record<Kind, StoredFile>>; sentAt?: string; ref?: string };
type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

function isKind(value: unknown): value is Kind {
  return typeof value === "string" && Object.hasOwn(KINDS, value);
}
function baseDir(): string {
  return path.join(storageRoot(), "coach-applications");
}
function dirOf(id: string): string {
  return path.join(baseDir(), id);
}
function fileOf(id: string, kind: Kind, f: StoredFile): string {
  return path.join(dirOf(id), kind + f.ext);
}
async function readMeta(id: unknown): Promise<Meta | null> {
  if (typeof id !== "string" || !ID.test(id)) return null;
  try {
    return JSON.parse(await readFile(path.join(dirOf(id), "meta.json"), "utf8")) as Meta;
  } catch {
    return null;
  }
}
async function writeMeta(id: string, meta: Meta): Promise<void> {
  await writeFile(path.join(dirOf(id), "meta.json"), JSON.stringify(meta, null, 2));
}

/** Supprime les vieux dossiers. */
async function cleanup(): Promise<void> {
  let ids: string[] = [];
  try {
    ids = await readdir(baseDir());
  } catch {
    return;
  }
  const now = Date.now();
  for (const id of ids) {
    const meta = await readMeta(id);
    if (!meta) continue;
    const days = (now - Date.parse(meta.createdAt)) / 86_400_000;
    if (days > KEEP_DAYS || (!meta.sentAt && days > KEEP_UNSENT_DAYS)) await rm(dirOf(id), { recursive: true, force: true });
  }
}

/** Nouveau dossier de candidature : rend son numéro (secret, sert aussi de lien vers les fichiers). */
export async function startApplication(): Promise<string> {
  await cleanup().catch((error) => console.error("[coach-applications] cleanup:", error));
  const id = randomUUID();
  await mkdir(dirOf(id), { recursive: true });
  await writeMeta(id, { createdAt: new Date().toISOString(), files: {} });
  return id;
}

/** Un morceau d'un fichier (le premier, offset 0, recommence le fichier). */
export async function addChunk(input: {
  id: unknown;
  kind: unknown;
  name: string;
  type: string;
  offset: number;
  data: Buffer;
}): Promise<Result<{ size: number }>> {
  const meta = await readMeta(input.id);
  const id = input.id as string;
  if (!meta || meta.sentAt) return { ok: false, error: "Ce dossier n’existe plus. Recommencez votre candidature." };
  if (!isKind(input.kind)) return { ok: false, error: "Fichier inconnu." };
  const kind = input.kind;
  const rule = KINDS[kind];

  if (input.offset === 0) {
    const name = cleanFileName(input.name);
    const type = input.type.slice(0, 100);
    if (!rule.ok(type, name)) return { ok: false, error: "Ce type de fichier n’est pas accepté." };
    const old = meta.files[kind];
    if (old) await rm(fileOf(id, kind, old), { force: true });
    meta.files[kind] = { name, type, ext: safeExtension(name), size: 0 };
  }
  const f = meta.files[kind];
  if (!f) return { ok: false, error: "Envoi interrompu. Recommencez." };
  const target = fileOf(id, kind, f);
  const current = input.offset === 0 ? 0 : await stat(target).then((s) => s.size, () => -1);
  if (current !== input.offset) return { ok: false, error: "Envoi interrompu. Recommencez." };
  if (current + input.data.length > rule.max) return { ok: false, error: `Fichier trop lourd (${rule.max / MB} Mo maximum).` };

  if (input.offset === 0) await writeFile(target, input.data);
  else await appendFile(target, input.data);
  f.size = current + input.data.length;
  await writeMeta(id, meta);
  return { ok: true, size: f.size };
}

/** Un fichier d'une candidature envoyée (lien de l'e-mail). */
export async function openApplicationFile(
  id: string,
  kind: string,
): Promise<{ path: string; size: number; mime: string; name: string } | null> {
  const meta = await readMeta(id);
  if (!meta?.sentAt || !isKind(kind)) return null;
  const f = meta.files[kind];
  if (!f) return null;
  const file = fileOf(id, kind, f);
  const info = await stat(file).catch(() => null);
  if (!info) return null;
  return { path: file, size: info.size, mime: f.type || "application/octet-stream", name: f.name };
}

/* ---------- Envoi ---------- */

type Slots = { formule: string; lignes: string[] };
type Application = {
  nom: string;
  prenom: string;
  whatsapp: string;
  email: string;
  adresse: string;
  niveau: string;
  experience: string;
  videoLien: string;
  creneaux: Slots[];
  precisions: string;
};

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function parse(body: Record<string, unknown>): Result<{ app: Application }> {
  const app: Application = {
    nom: text(body.nom, 80),
    prenom: text(body.prenom, 80),
    whatsapp: text(body.whatsapp, 30),
    email: text(body.email, 120),
    adresse: text(body.adresse, 200),
    niveau: text(body.niveau, 60),
    experience: text(body.experience, 4000),
    videoLien: text(body.videoLien, 500),
    precisions: text(body.precisions, 1000),
    creneaux: (Array.isArray(body.creneaux) ? body.creneaux : [])
      .slice(0, 12)
      .map((c) => {
        const row = (c ?? {}) as Record<string, unknown>;
        const lignes = (Array.isArray(row.lignes) ? row.lignes : []).slice(0, 7).map((l) => text(l, 200)).filter(Boolean);
        return { formule: text(row.formule, 80), lignes };
      })
      .filter((c) => c.formule && c.lignes.length),
  };
  if (!app.nom || !app.prenom || !app.whatsapp || !app.adresse || !app.niveau) {
    return { ok: false, error: "Il manque des informations. Recommencez votre candidature." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(app.email)) return { ok: false, error: "L’adresse e-mail n’est pas valide." };
  if (app.experience.length < 30) return { ok: false, error: "Décrivez votre expérience en quelques lignes." };
  if (app.videoLien && !/^https?:\/\//i.test(app.videoLien)) return { ok: false, error: "Le lien de la vidéo n’est pas valide." };
  if (!app.creneaux.length) return { ok: false, error: "Sélectionnez au moins un créneau dans une formule." };
  return { ok: true, app };
}

function mailer() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, "");
  if (!user || !pass) return null;
  // Port 587 (STARTTLS) : le serveur Hetzner bloque le port 465 vers l'extérieur
  const port = Number(process.env.SMTP_PORT || 587);
  return {
    from: user,
    transport: nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: { user, pass },
      // Réponse claire au candidat plutôt qu'une page qui attend sans fin
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 45_000,
    }),
  };
}

const when = () =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Indian/Antananarivo" }).format(new Date());

/**
 * La candidature complète : fiche PDF + certificat + photo + vidéo, envoyés par e-mail.
 * `baseUrl` : l'adresse de l'application, pour les liens des fichiers trop lourds.
 */
export async function sendApplication(body: Record<string, unknown>, baseUrl: string): Promise<Result<{ ref: string }>> {
  const meta = await readMeta(body.id);
  if (!meta) return { ok: false, error: "Votre dossier n’a pas été trouvé. Recommencez votre candidature." };
  const id = body.id as string;
  if (meta.sentAt && meta.ref) return { ok: true, ref: meta.ref };
  // Champ caché rempli = robot : on fait comme si c'était envoyé
  if (text(body.website, 200)) return { ok: true, ref: "—" };

  const parsed = parse(body);
  if (!parsed.ok) return parsed;
  const app = parsed.app;
  const { diplome, photo, video } = meta.files;
  if (!diplome?.size || !photo?.size) return { ok: false, error: "Il manque le certificat ou la photo. Recommencez votre candidature." };
  if (!video?.size && !app.videoLien) return { ok: false, error: "Il manque la vidéo. Recommencez votre candidature." };

  const mail = mailer();
  if (!mail) {
    console.error("[coach-applications] SMTP_USER / SMTP_PASS manquants : candidature gardée sur le disque", id);
    return { ok: false, error: "L’envoi par e-mail n’est pas encore prêt de notre côté." };
  }

  const ref = `C-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${id.slice(0, 4).toUpperCase()}`;
  const who = `${app.prenom} ${app.nom}`;
  const pdf = await applicationPdf(app, ref, { diplome, photo, video });
  const pdfPath = path.join(dirOf(id), "candidature.pdf");
  await writeFile(pdfPath, pdf);
  await writeFile(path.join(dirOf(id), "application.json"), JSON.stringify(app, null, 2));

  // Pièces jointes dans l'ordre ; ce qui dépasse la taille d'un e-mail part en lien.
  const fileName = (label: string, f: StoredFile) => cleanFileName(`${label} - ${who}${f.ext || ""}`);
  const items: { label: string; kind: Kind | null; name: string; path: string; size: number }[] = [
    { label: "la fiche de candidature (PDF) : informations et créneaux disponibles", kind: null, name: cleanFileName(`Candidature - ${who}.pdf`), path: pdfPath, size: pdf.length },
    { label: "le certificat ou diplôme (PDF)", kind: "diplome", name: fileName("Certificat", diplome), path: fileOf(id, "diplome", diplome), size: diplome.size },
    { label: "la photo portrait", kind: "photo", name: fileName("Photo", photo), path: fileOf(id, "photo", photo), size: photo.size },
    ...(video?.size
      ? [{ label: "la vidéo de présentation", kind: "video" as Kind, name: fileName("Video", video), path: fileOf(id, "video", video), size: video.size }]
      : []),
  ];
  let used = 0;
  const attached: typeof items = [];
  const linked: (typeof items[number] & { url: string })[] = [];
  for (const item of items) {
    if (item.kind && used + item.size > MAIL_BUDGET) {
      linked.push({ ...item, url: `${baseUrl}/api/coach-application/${id}/${item.kind}` });
    } else {
      used += item.size;
      attached.push(item);
    }
  }

  const lines = [
    "Bonjour Rindra,",
    "",
    `Nouvelle candidature de coach d’anglais : ${who} (niveau ${app.niveau}).`,
    "",
    `WhatsApp : ${app.whatsapp}`,
    `E-mail : ${app.email}`,
    `Adresse : ${app.adresse}`,
    "",
    "En pièces jointes :",
    ...attached.map((a) => `- ${a.label}`),
    ...(linked.length
      ? ["", `Trop lourd pour l’e-mail, à télécharger (lien valable ${KEEP_DAYS} jours) :`, ...linked.map((l) => `- ${l.label} : ${l.url}`)]
      : []),
    ...(app.videoLien ? ["", `Vidéo en ligne : ${app.videoLien}`] : []),
    "",
    `Référence : ${ref} · envoyée le ${when()}`,
    "Répondez à cet e-mail pour écrire directement au candidat.",
  ];

  await mail.transport.sendMail({
    from: { name: "Candidatures – misterrindra.mg", address: mail.from },
    to: process.env.APPLY_EMAIL_TO || "misterrindra@gmail.com",
    replyTo: { name: who, address: app.email },
    subject: `Candidature coach d’anglais – ${who}`,
    text: lines.join("\n"),
    attachments: attached.map((a) => ({ filename: a.name, path: a.path })),
  });

  meta.sentAt = new Date().toISOString();
  meta.ref = ref;
  await writeMeta(id, meta);
  return { ok: true, ref };
}

/* ---------- La fiche PDF ---------- */

const BX = rgb(0x93 / 255, 0x0a / 255, 0x39 / 255);
const GOLD = rgb(0xf7 / 255, 0xc9 / 255, 0x48 / 255);
const INK = rgb(0x22 / 255, 0x19 / 255, 0x2e / 255);
const MUTE = rgb(0x62 / 255, 0x5a / 255, 0x70 / 255);
const LINE = rgb(0xf0 / 255, 0xe2 / 255, 0xe8 / 255);
const WHITE = rgb(1, 1, 1);
const W = 595.28;
const H = 841.89;
const M = 50;

/** Les caractères que la police du PDF ne sait pas écrire deviennent « ? ». */
function safe(font: PDFFont, value: string): string {
  let out = "";
  for (const ch of value.normalize("NFC").replace(/\t/g, " ")) {
    try {
      font.encodeText(ch);
      out += ch;
    } catch {
      out += "?";
    }
  }
  return out;
}

function wrap(value: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of value.split(/\r?\n/).map((p) => safe(font, p))) {
    let line = "";
    for (let word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width) {
        line = next;
        continue;
      }
      if (line) out.push(line);
      while (font.widthOfTextAtSize(word, size) > width) {
        let k = word.length - 1;
        while (k > 1 && font.widthOfTextAtSize(word.slice(0, k), size) > width) k--;
        out.push(word.slice(0, k));
        word = word.slice(k);
      }
      line = word;
    }
    out.push(line);
  }
  return out;
}

async function applicationPdf(
  app: Application,
  ref: string,
  files: { diplome: StoredFile; photo: StoredFile; video?: StoredFile },
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Candidature coach d’anglais – ${app.prenom} ${app.nom}`);
  doc.setAuthor("misterrindra.mg");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const ensure = (h: number) => {
    if (y - h < M + 20) {
      page = doc.addPage([W, H]);
      y = H - M;
    }
  };
  const write = (value: string, x: number, size: number, f: PDFFont, color = INK) =>
    page.drawText(safe(f, value), { x, y, size, font: f, color });

  // En-tête
  page.drawRectangle({ x: 0, y: H - 112, width: W, height: 112, color: BX });
  page.drawRectangle({ x: 0, y: H - 118, width: W, height: 6, color: GOLD });
  y = H - 58;
  write("Candidature coach d’anglais", M, 22, bold, WHITE);
  y = H - 82;
  write("Personal English Coaching with Rindra – Tomes Club", M, 11, font, WHITE);
  const stamp = `Réf. ${ref}`;
  y = H - 58;
  write(stamp, W - M - bold.widthOfTextAtSize(safe(bold, stamp), 10), 10, bold, GOLD);
  const date = when();
  y = H - 82;
  write(date, W - M - font.widthOfTextAtSize(safe(font, date), 9), 9, font, WHITE);

  y = H - 160;
  write(`${app.prenom} ${app.nom}`, M, 20, bold);
  y -= 34;

  const section = (title: string) => {
    ensure(50);
    y -= 6;
    page.drawRectangle({ x: M, y: y - 3, width: 4, height: 16, color: GOLD });
    write(title, M + 12, 13, bold, BX);
    y -= 12;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: LINE });
    y -= 20;
  };
  const LABEL = 150;
  const row = (label: string, value: string) => {
    const lines = wrap(value || "—", font, 11, W - 2 * M - LABEL);
    ensure(lines.length * 15 + 6);
    write(label, M, 10, bold, MUTE);
    for (const line of lines) {
      write(line, M + LABEL, 11, font);
      y -= 15;
    }
    y -= 6;
  };
  const paragraph = (value: string, indent = 0) => {
    for (const line of wrap(value || "—", font, 11, W - 2 * M - indent)) {
      ensure(15);
      write(line, M + indent, 11, font);
      y -= 15;
    }
    y -= 6;
  };

  section("Coordonnées");
  row("Nom", app.nom);
  row("Prénom", app.prenom);
  row("Numéro WhatsApp", app.whatsapp);
  row("Adresse e-mail", app.email);
  row("Adresse", app.adresse);

  section("Profil");
  row("Niveau d’anglais", app.niveau);
  ensure(30);
  write("Expérience d’enseignement", M, 10, bold, MUTE);
  y -= 16;
  paragraph(app.experience);

  section("Matériel");
  row("Ordinateur", "Oui");
  row("Connexion internet", "Oui");

  section("Documents");
  row("Certificat ou diplôme", `${files.diplome.name} (joint à l’e-mail, en PDF)`);
  row("Photo portrait", `${files.photo.name} (jointe à l’e-mail)`);
  row("Vidéo", [files.video ? `${files.video.name} (jointe à l’e-mail ou à télécharger)` : "", app.videoLien].filter(Boolean).join("\n"));

  section("Contrat et accord");
  row("Commission", "Accepte d’être rémunéré à la commission : 60 % du tarif de chaque client, pour toutes les formules.");
  row("Consentement", "Accepte que ses informations et ses documents soient utilisés pour étudier la candidature.");

  section("Créneaux disponibles (de 8h à 20h)");
  for (const c of app.creneaux) {
    ensure(36);
    write(c.formule, M, 11, bold, BX);
    y -= 16;
    for (const l of c.lignes) paragraph(l, 14);
    y -= 4;
  }

  if (app.precisions) {
    section("Précisions");
    paragraph(app.precisions);
  }

  // Pied de page
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const label = safe(font, `${app.prenom} ${app.nom} · Page ${i + 1} / ${pages.length}`);
    p.drawText(label, { x: W - M - font.widthOfTextAtSize(label, 8), y: 28, size: 8, font, color: MUTE });
  });
  return doc.save();
}
