// Les choix proposés dans le formulaire d'accueil.
// Fichier partagé entre le navigateur (affichage) et le serveur (vérification).

export const OCCUPATIONS = [
  {
    kind: "student",
    label: "Student",
    detailLabel: "What do you study?",
    placeholder: "e.g. Computer science",
  },
  {
    kind: "employee",
    label: "Employee",
    detailLabel: "What is your job?",
    placeholder: "e.g. Accountant",
  },
  {
    kind: "entrepreneur",
    label: "Entrepreneur",
    detailLabel: "What is your business?",
    placeholder: "e.g. Online shop",
  },
  {
    kind: "jobSeeker",
    label: "Job seeker",
    detailLabel: "What kind of job are you looking for?",
    placeholder: "e.g. Tourism",
  },
  {
    kind: "other",
    label: "Other",
    detailLabel: "Tell us more",
    placeholder: "e.g. Retired",
  },
] as const;

export type OccupationKind = (typeof OCCUPATIONS)[number]["kind"];

/**
 * Le type d utilisateur. Tout le monde est "member" au départ :
 * Leader et Teacher sont des demandes que l admin doit valider.
 */
export const USER_TYPES = [
  { value: "member", label: "Member", hint: "I practice my English" },
  { value: "leader", label: "Leader", hint: "I lead a group" },
  { value: "teacher", label: "Coach", hint: "I teach English" },
] as const;

export type UserType = (typeof USER_TYPES)[number]["value"];

/**
 * Tous les statuts. Leader et Coach (valeur "teacher" en base) : donnés par l admin, sans abonnement.
 * Class Member (valeur "student") et Pro Member (valeur "pro") viennent d un abonnement de 30 jours
 * (payé, ou donné par l admin) : à la fin, le statut redevient Member (voir src/lib/tickets.ts).
 */
export const ROLES = [
  { value: "member", label: "Member" },
  { value: "student", label: "Class Member" },
  { value: "pro", label: "Pro Member" },
  { value: "leader", label: "Leader" },
  { value: "teacher", label: "Coach" },
] as const;

/** Les statuts que l admin choisit à la main (Class / Pro viennent d un abonnement). */
export const MANUAL_ROLES = ["member", "leader", "teacher"] as const;

export type Role = (typeof ROLES)[number]["value"];

export const isRole = (value: unknown): value is Role => ROLES.some((role) => role.value === value);

export const userTypeLabel = (value: string | null | undefined): string =>
  ROLES.find((role) => role.value === value)?.label ?? "Member";

export const ENGLISH_LEVELS = [
  { value: "beginner", label: "Beginner", hint: "I am just starting" },
  { value: "elementary", label: "Elementary", hint: "I know simple phrases" },
  { value: "intermediate", label: "Intermediate", hint: "I can hold a conversation" },
  { value: "advanced", label: "Advanced", hint: "I am fluent in most situations" },
] as const;

export const LANGUAGE_OPTIONS = ["Malagasy", "French", "English"];

export const INTEREST_OPTIONS = [
  "Travel",
  "Music",
  "Movies & series",
  "Business",
  "Technology",
  "Sports",
  "Reading",
  "Cooking",
  "Gaming",
  "Culture",
];

export const MAX_PHOTO_BYTES = 3 * 1024 * 1024; // 3 Mo
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
