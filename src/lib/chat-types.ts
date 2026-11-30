// Les types de la messagerie coach <-> membre (utilisables côté serveur et navigateur).

/** Un fichier joint à un message (photo, vidéo, document...). */
export type ChatFile = {
  name: string;
  mime: string;
  size: number;
  /** pdf | image | video | audio | office | other */
  kind: string;
  /** L'adresse pour l'afficher (ajouter ?download=1 pour le télécharger) */
  url: string;
};

export type ChatMessage = {
  id: string;
  /** true = écrit par le coach, false = écrit par le membre */
  fromCoach: boolean;
  /** Le texte (vide si le message est seulement un fichier) */
  body: string;
  file: ChatFile | null;
  /** Date au format ISO */
  createdAt: string;
};

/** Une ligne de la liste des discussions (côté admin). */
export type Conversation = {
  userId: string;
  name: string;
  hasPhoto: boolean;
  lastBody: string | null;
  lastFromCoach: boolean;
  lastAt: string | null;
  /** Messages du membre que le coach n'a pas encore lus */
  unread: number;
};

/** Les réactions possibles à un message du groupe (des icônes dessinées, jamais d'emoji). */
export const REACTION_KINDS = ["like", "love", "haha", "wow", "sad"] as const;

/** Une réaction sous un message : combien de personnes, et si j'en fais partie. */
export type ReactionCount = { kind: string; count: number; mine: boolean };

/** Longueur maximum d'un message. */
export const MAX_MESSAGE_LENGTH = 2000;

/** Le texte court d'un message dans une liste : son texte, ou "File: nom du fichier". */
export function messagePreview(body: string, fileName: string | null | undefined): string {
  return body || (fileName ? `File: ${fileName}` : "");
}
