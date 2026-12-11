import type { Metadata } from "next";
import { markTabRead } from "@/lib/notifications";
import Link from "next/link";
import { Suspense } from "react";
import { delay, GlassCard, PageHeader } from "@/components/app-ui";
import { listActiveCalls } from "@/lib/calls";
import { listMembers, type MemberCard } from "@/lib/members";
import { prisma } from "@/lib/prisma";
import { requireMember } from "@/lib/session";
import { RandomSearchCard } from "./random-search";

export const metadata: Metadata = { title: "Calls" };

// Page /calls : le radar « partenaire au hasard » et les appels en cours.
// (Appeler un membre choisi : depuis la page Members ou sa fiche.)
export default function CallsPage() {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
      <CallsHome />
    </Suspense>
  );
}

async function CallsHome() {
  const user = await requireMember();
  // Ce menu est ouvert : sa pastille disparaît
  await markTabRead(user.id, "calls");
  const [members, activeCalls, myProfile] = await Promise.all([
    // Tout le monde (0 = pas de limite), avec "en ligne" et "je le suis".
    listMembers(user.id, 0),
    listActiveCalls(user.id),
    prisma.profile.findUnique({ where: { userId: user.id }, select: { lastName: true, photoType: true } }),
  ]);

  // Les photos qui sortent sur le radar : en ligne et suivis d'abord, puis ceux qui ont une photo.
  const people = [...members]
    .sort((a, b) => priority(a) - priority(b) || Number(b.hasPhoto) - Number(a.hasPhoto) || a.firstName.localeCompare(b.firstName))
    .slice(0, 7)
    .map((member) => ({ id: member.id, name: `${member.firstName} ${member.lastName}`, hasPhoto: member.hasPhoto }));
  const onlineCount = members.filter((member) => member.online).length;

  return (
    <>
      <PageHeader eyebrow="One-to-one" title="Calls" subtitle={`Ready to speak English, ${user.firstName}?`} />

      <div className="space-y-5">
        {/* Téléphone : si le radar est en dernier, il touche le bas (on annule la marge de la colonne) */}
        <div className={`anim-rise ${activeCalls.length === 0 ? "max-sm:-mb-4" : ""}`} style={delay(150)}>
          <RandomSearchCard
            me={{ id: user.id, name: `${user.firstName} ${myProfile?.lastName ?? ""}`.trim(), hasPhoto: Boolean(myProfile?.photoType) }}
            people={people}
            onlineCount={onlineCount}
          />
        </div>

        {activeCalls.length > 0 && (
          <GlassCard className="anim-rise" style={delay(250)}>
            <h2 className="mb-3 font-display text-lg font-bold text-white">Calls in progress</h2>
            <ul className="space-y-3">
              {activeCalls.map((call) => (
                <li
                  key={call.id}
                  className="neu-inset flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5"
                >
                  <div className="min-w-0 text-sm">
                    <p className="font-semibold text-white">
                      {call.startedByMe ? "Started by you" : `${call.startedByName} is calling you`}
                    </p>
                    <p className="break-words text-white/60">With {call.otherNames.join(", ")}</p>
                  </div>
                  <Link
                    href={`/call/${call.id}`}
                    className="neu-btn shrink-0 rounded-full bg-brand px-4 py-2 text-sm font-bold text-white shadow-md"
                  >
                    Join
                  </Link>
                </li>
              ))}
            </ul>
          </GlassCard>
        )}

      </div>
    </>
  );
}

/**
 * L'ordre des photos du radar :
 * 0 = je le suis ET il est en ligne, 1 = en ligne, 2 = je le suis (hors ligne), 3 = les autres.
 */
function priority(member: MemberCard): number {
  if (member.following && member.online) return 0;
  if (member.online) return 1;
  if (member.following) return 2;
  return 3;
}
