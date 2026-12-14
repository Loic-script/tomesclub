// Redemander quelque chose au serveur régulièrement (pastilles, messages, appel entrant).
// Navigateur seulement : à utiliser dans un useEffect.

/** Une demande sans réponse depuis ce temps est oubliée (réseau coupé au milieu). */
const FORGET_AFTER_MS = 20_000;

/**
 * Lance `load` tout de suite, puis toutes les `everyMs`. Rend la fonction qui arrête tout.
 *  - jamais deux demandes en même temps : sur un réseau lent, elles ne s'empilent pas ;
 *  - rien quand l'écran est caché, et tout de suite quand on revient ;
 *  - une erreur de réseau n'arrête rien : on réessaie au prochain tour.
 */
export function startPolling(load: () => Promise<void>, everyMs: number): () => void {
  let startedAt = 0;

  const run = async () => {
    if (document.visibilityState === "hidden") return;
    const now = Date.now();
    if (startedAt && now - startedAt < FORGET_AFTER_MS) return;
    startedAt = now;
    try {
      await load();
    } catch {
      // Pas de réseau : prochain tour.
    } finally {
      if (startedAt === now) startedAt = 0;
    }
  };

  const timer = setInterval(run, everyMs);
  document.addEventListener("visibilitychange", run);
  void run();

  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", run);
  };
}
