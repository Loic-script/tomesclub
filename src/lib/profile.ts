import "server-only";
import type { ProfileFormInitial } from "@/components/profile-form";
import {
  ENGLISH_LEVELS,
  MAX_PHOTO_BYTES,
  OCCUPATIONS,
  PHOTO_TYPES,
  USER_TYPES,
  userTypeLabel,
} from "@/lib/onboarding-options";
import { notifyAdmin } from "@/lib/admin-notifications";
import { prisma } from "@/lib/prisma";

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

  // --- Type d'utilisateur (Leader / Teacher = demande à valider par l'admin) ---
  const userType = String(formData.get("userType") ?? "");
  if (!USER_TYPES.some((type) => type.value === userType)) return "Please choose a valid user type.";

  // --- Photo (facultative ; si absente, on garde l'ancienne) ---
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
    select: { completedAt: true, role: true, roleRequest: true },
  });

  // Le type : "member" est immédiat. Leader / Teacher restent en attente jusqu'à la validation.
  // Un Class / Pro Member qui choisit "Member" garde son statut (il vient de son abonnement).
  const currentRole = before?.role ?? "member";
  const roleRequest = userType === "member" || userType === currentRole ? null : userType;
  const memberRole = currentRole === "student" || currentRole === "pro" ? currentRole : "member";
  const roleData = userType === "member" ? { role: memberRole, roleRequest } : { roleRequest };
  const newRequest = roleRequest !== null && roleRequest !== before?.roleRequest;

  await prisma.profile.upsert({
    where: { userId },
    create: { userId, ...data, ...roleData },
    update: { ...data, ...roleData },
  });

  if (newRequest) {
    await notifyAdmin({
      kind: "role",
      title: `${firstName} ${lastName} asks to be a ${userTypeLabel(userType)}`,
      body: "Open the profile to accept or refuse.",
      link: `/admin/members/${userId}`,
    });
  }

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
    // Class / Pro Member (valeur "member" du formulaire) : le choix s'affiche « Class Member » ou « Pro Member »
    userType: profile.roleRequest ?? (profile.role === "student" || profile.role === "pro" ? "member" : profile.role),
    userTypePending: Boolean(profile.roleRequest),
    memberLabel: profile.role === "student" ? "Class Member" : profile.role === "pro" ? "Pro Member" : null,
    photoUrl: profile.photoType ? `/api/profile/photo/${userId}?v=${profile.updatedAt.getTime()}` : null,
  };
}
