"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MessagesHub } from "./messages-hub";

// Le bouton rond qui flotte en bas à droite de l'espace membre :
// il ouvre la discussion avec le coach. Une pastille montre les messages pas lus.

const PEEK_MS = 20 * 1000;

export function CoachChat() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  // Fenêtre fermée : on regarde de temps en temps s'il y a un nouveau message.
  useEffect(() => {
    if (open) return;
    let alive = true;
    const peek = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        // Les messages pas lus : la discussion avec le coach + le groupe
        const responses = await Promise.all(
          ["/api/chat?peek=1", "/api/group?peek=1"].map((url) => fetch(url, { cache: "no-store" })),
        );
        if (responses.some((response) => !response.ok)) return;
        const counts = (await Promise.all(responses.map((response) => response.json()))) as { unread?: number }[];
        if (alive) setUnread(counts.reduce((sum, data) => sum + (data.unread ?? 0), 0));
      } catch {
        // Pas de réseau : on réessaie plus tard.
      }
    };
    void peek();
    const timer = setInterval(peek, PEEK_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [open]);

  // La touche Échap ferme la fenêtre.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function toggle() {
    setOpen((value) => !value);
    setUnread(0);
  }

  // Sur la page du chat de groupe, le bouton rond cacherait « Envoyer » : on ne le montre pas.
  // Téléphone : jamais de bouton rond (la messagerie est dans le menu « Messages » du rail).
  const pathname = usePathname();
  if (pathname === "/group") return null;

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label="Messages"
          className="anim-pop fixed inset-x-3 bottom-4 z-50 max-sm:!hidden sm:bottom-24 flex h-[min(70dvh,520px)] flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#22103a]/95 shadow-2xl shadow-black/50 backdrop-blur-xl sm:inset-x-auto sm:right-6 sm:w-[360px]"
        >
          {/* La messagerie : Coach ou Groupe Tomes Club */}
          <MessagesHub variant="panel" onClose={() => setOpen(false)} />
        </section>
      )}

      {/* Le bouton flottant (caché sur téléphone quand la fenêtre est ouverte) */}
      <button
        type="button"
        onClick={toggle}
        aria-label={open ? "Close the chat" : unread > 0 ? `Messages: ${unread} new` : "Message the admin"}
        aria-expanded={open}
        className={`fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-50 size-14 items-center justify-center rounded-full bg-gradient-to-br from-accent to-brand text-white shadow-xl shadow-black/40 ring-1 ring-white/25 transition duration-300 hover:scale-110 active:scale-95 sm:bottom-6 sm:right-6 max-sm:!hidden ${
          open ? "hidden sm:flex" : "flex"
        }`}
      >
        {open ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-6" aria-hidden>
            <path d="m6 9 6 6 6-6" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-6" aria-hidden>
            <path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.4A8.5 8.5 0 1 1 21 11.5Z" />
            <path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" />
          </svg>
        )}
        {!open && unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white shadow ring-2 ring-[#22103a]">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
    </>
  );
}
