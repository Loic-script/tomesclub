import { unstable_isUnrecognizedActionError } from "next/navigation";

// Quand une nouvelle version de l'application est mise en ligne, une page restée ouverte
// cherche encore les anciens fichiers : ses boutons ne marchent plus. On la recharge toute seule.

const KEY = "tc:reloaded-at";
/** Au plus un rechargement automatique par minute (jamais de boucle). */
const ONCE_EVERY_MS = 60_000;

/** L'erreur vient-elle d'une page ouverte avant la dernière mise en ligne ? */
function isOldVersion(error: unknown): boolean {
  if (unstable_isUnrecognizedActionError(error)) return true;
  if (!(error instanceof Error)) return false;
  return /ChunkLoadError|Loading (CSS )?chunk|Failed to load chunk|dynamically imported module|Importing a module script failed/i.test(
    `${error.name} ${error.message}`,
  );
}

/** Recharge la page si elle est trop vieille. Rend true si le rechargement commence. */
export function reloadIfOldVersion(error: unknown): boolean {
  if (!isOldVersion(error)) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < ONCE_EVERY_MS) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Stockage bloqué : sans mémoire, on ne risque pas une boucle.
    return false;
  }
  window.location.reload();
  return true;
}
