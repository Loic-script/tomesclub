import type { Metadata } from "next";
import { Suspense } from "react";
import { PlacementTest } from "@/components/placement-test";
import { latestPlacement, publicSections } from "@/lib/placement";
import { requireMember } from "@/lib/session";
import { submitPlacementAction } from "./actions";

export const metadata: Metadata = { title: "English Placement Test" };

// Page /level-test : le test de niveau d'anglais, en plein écran (sans le menu de l'application).
// Obligatoire avant le premier cours ; on peut le repasser ensuite.
export default function LevelTestPage() {
  return (
    <Suspense fallback={<p className="m-auto p-10 text-center text-zinc-500">Loading...</p>}>
      <LevelTest />
    </Suspense>
  );
}

async function LevelTest() {
  const user = await requireMember();
  const previous = await latestPlacement(user.id);
  return (
    <PlacementTest
      firstName={user.firstName}
      sections={publicSections()}
      firstTime={previous === null}
      onSubmit={submitPlacementAction}
    />
  );
}
