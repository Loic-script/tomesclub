"use client";

import { PageError } from "@/components/page-error";

// Les autres pages (salle vidéo, appel, leçon, admin, connexion) : même carte, sur le fond du club.
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex min-h-dvh flex-1 items-center bg-[linear-gradient(160deg,#1a1150,#45091f_45%,#7a082e)] px-4">
      <PageError error={error} retry={retry} home={{ href: "/", label: "Back to Tomes Club" }} />
    </main>
  );
}
