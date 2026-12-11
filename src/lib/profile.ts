import "server-only";
import type { ProfileFormInitial } from "@/components/profile-form";
import {
  ENGLISH_LEVELS,
  MAX_PHOTO_BYTES,
  OCCUPATIONS,
  PHOTO_TYPES,
} from "@/lib/onboarding-options";
import { notifyAdmin } from "@/lib/admin-notifications";
import { asPayMethod } from "@/lib/payment-methods";
import { prisma } from "@/lib/prisma";
import { activePlan, isPlanId, PLANS } from "@/lib/tickets-shared";
import { createTicketOrder } from "@/lib/tickets";

// Lire et enregistrer la fiche d'un membre (côté serveur).

/** Le strict nécessaire pour savoir si le formulaire d'accueil est terminé. */
export function getProfileSummary(userId: string) {
  return prisma.profile.findUnique({
    where: { userId },
    select: { firstName: true, completedAt: true },
  });
}

/** La fiche complète (sans les octets de la photo, trop lourds). */
export function getFullProfile(userId: string) {
  return prisma.profile.findUnique({
    where: { userId },
    select: {
      firstName: true,
      lastName: true,
      birthDate: true,
      country: true,
      city: true,
      phone: true,
      occupations: true,
      languages: true,
      englishLevel: true,
      interests: true,
      photoType: true,
      completedAt: true,
      updatedAt: true,
      role: true,
      roleRequest: true,
      plan: true,
      ticketsPlanUntil: true,
    },
  });
}

/**
 * Vérifie puis enregistre la fiche envoyée par le formulaire (accueil OU modification).
 * Renvoie un message d'erreur, ou null si tout est bon.
 */
export async function saveProfileFromForm(
  userId: string,
  formData: FormData,
): Promise<string | null> {
  const text = (key: string): string | null => {
    const value = String(formData.get(key) ?? "").trim();
    return value ? value.slice(0, 200) : null;
  };

  // --- Identité ---
  const firstName = String(formData.get("firstName") ?? "").trim().slice(0, 100);
  const lastName = String(formData.get("lastName") ?? "").trim().slice(0, 100);
  if (!firstName || !lastName) return "Please fill in your first and last name.";

  let birthDate: Date | null = null;
  if (!formData.get("birthDate")) return "Please give your date of birth.";
  if (!text("country")) return "Please choose your country.";
  const birthRaw = String(formData.get("birthDate") ?? "");
  if (birthRaw) {
    const parsed = new Date(`${birthRaw}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed > new Date()) {
      return "The birth date is not valid.";
    }
    birthDate = parsed;
  }

  // --- Occupations (chaque case cochée doit avoir son détail) ---
  const checkedKinds = formData.getAll("occupations").map(String);
  const occupations: { kind: string; detail: string }[] = [];
  for (const occupation of OCCUPATIONS) {
    if (!checkedKinds.includes(occupation.kind)) continue;
    const detail = String(formData.get(`occupationDetail_${occupation.kind}`) ?? "")
      .trim()
      .slice(0, 200);
    occupations.push({ kind: occupation.kind, detail });
  }

  // --- Langues, niveau, centres d'intérêt ---
  const englishLevel = String(formData.get("englishLevel") ?? "");
  if (!ENGLISH_LEVELS.some((level) => level.value === englishLevel)) {
    return "Please choose your English level.";
  }

  const cleanList = (values: FormDataEntryValue[]): string[] =>
    [
      ...new Set(values.map((value) => String(value).trim().slice(0, 50)).filter(Boolean)),
    ].slice(0, 20);
  if (occupations.length === 0) return "Please check at least one occupation.";
  const languages = cleanList(formData.getAll("languages"));
  if (languages.length === 0) return "Please add at least one language you speak.";
  const interests = cleanList(formData.getAll("interests"));

  // --- L'abonnement choisi à l'inscription (champ absent = rien à acheter) ---
  // Class / Pro : le paiement part à l'admin ; le membre reste Member jusqu'à la vérification.
  const plan = String(formData.get("plan") ?? "member");
  if (plan !== "member" && !isPlanId(plan)) return "Please choose a valid plan.";

  // --- Photo (obligatoire à l'inscription, vérifiée plus bas ; si absente, on garde l'ancienne) ---
  let photo: Uint8Array<ArrayBuffer> | null = null;
  let photoType: string | null = null;
  const file = formData.get("photo");
  if (file instanceof File && file.size > 0) {
    if (!PHOTO_TYPES.includes(file.type)) return "The photo must be a JPG, PNG or WebP image.";
    if (file.size > MAX_PHOTO_BYTES) return "The photo is too big (3 MB maximum).";
    photo = new Uint8Array(await file.arrayBuffer());
    photoType = file.type;
  }

  const data = {
    firstName,
    lastName,
    birthDate,
    country: text("country"),
    city: text("city"),
    phone: text("phone"),
    occupations,
    languages,
    englishLevel,
    interests,
    completedAt: new Date(),
    ...(photo ? { photo, photoType } : {}),
  };

  // Première fiche terminée = nouveau membre : on prévient l'admin (après l'écriture).
  const before = await prisma.profile.findUnique({
    where: { userId },
    select: { completedAt: true, photoType: true },
  });

  // Inscription (fiche pas encore terminée) : la photo de profil est obligatoire
  if (!before?.completedAt && !photo && !before?.photoType) return "Please add a profile photo to finish.";

  // Le paiement d'abord : s'il manque la référence, rien n'est enregistré et le membre corrige.
  if (isPlanId(plan)) {
    const orderError = await createTicketOrder(
      { id: userId, name: `${firstName} ${lastName}` },
      { kind: plan, yearly: formData.get("yearly") === "1" },
      {
        method: asPayMethod(String(formData.get("payMethod") ?? "")),
        ref: String(formData.get("payRef") ?? ""),
        proofId: formData.get("payProofId") ? String(formData.get("payProofId")) : null,
      },
    );
    if (orderError) return orderError;
  }

  // Le rôle Leader / Coach et l'abonnement ne changent pas ici (admin et paiements seulement).
  await prisma.profile.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });

  if (!before?.completedAt) {
    await notifyAdmin({
      kind: "member",
      title: `${firstName} ${lastName} finished their profile`,
      body: [ENGLISH_LEVELS.find((level) => level.value === englishLevel)?.label, text("country")]
        .filter(Boolean)
        .join(" · "),
      link: `/admin/members/${userId}`,
    });
  }

  return null;
}

/** Les valeurs de départ du formulaire "Edit profile" (null si la fiche n'est pas terminée). */
export async function getProfileFormInitial(userId: string): Promise<ProfileFormInitial | null> {
  const profile = await getFullProfile(userId);
  if (!profile?.completedAt) return null;
  const occupations = Array.isArray(profile.occupations)
    ? (profile.occupations as { kind?: string; detail?: string }[]).flatMap((entry) =>
        entry.kind ? [{ kind: entry.kind, detail: entry.detail ?? "" }] : [],
      )
    : [];
  return {
    firstName: profile.firstName,
    lastName: profile.lastName,
    birthDate: profile.birthDate ? profile.birthDate.toISOString().slice(0, 10) : "",
    country: profile.country ?? "",
    city: profile.city ?? "",
    phone: profile.phone ?? "",
    occupations,
    languages: profile.languages,
    englishLevel: profile.englishLevel ?? "",
    interests: profile.interests,
    planLabel: (() => {
      const plan = activePlan(profile.plan, profile.ticketsPlanUntil);
      return plan ? PLANS[plan].label : null;
    })(),
    photoUrl: profile.photoType ? `/api/profile/photo/${userId}?v=${profile.updatedAt.getTime()}` : null,
  };
}
