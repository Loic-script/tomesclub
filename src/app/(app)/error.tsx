"use client";

import { PageError } from "@/components/page-error";

// Espace membre : la page a une erreur, mais les menus restent là.
export default function MemberError({ error, retry }: { error: unknown; retry: () => void }) {
  return <PageError error={error} retry={retry} home={{ href: "/home", label: "Back to Home" }} />;
}
