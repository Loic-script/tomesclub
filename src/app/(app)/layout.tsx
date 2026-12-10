import { Suspense, type ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { getGuideSteps } from "@/lib/guide";
import { connection } from "next/server";
import { CoachChat } from "@/components/coach-chat";
import { IncomingCall } from "@/components/incoming-call";
import { MemberTopBar } from "@/components/member-top-bar";
import { PushPrompt } from "@/components/push-notifications";
import { PresencePing } from "@/components/presence-ping";
import { SideCalendar } from "@/components/side-calendar";
import { SideCalendarWithEvents } from "@/components/side-calendar-events";
import { SideMembers, SideMembersFallback } from "@/components/side-members";
import { SideTickets } from "@/components/side-tickets";
import { titleText } from "@/lib/member-status";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { getWallet } from "@/lib/tickets";

// La coque de l'application membre : le fond sombre de la page d'authentification,
// avec les cartes claires en relief qui flottent dessus. Sur grand écran,
// un calendrier à gauche et une montre à droite habillent les côtés.
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="on-dark relative flex flex-1 flex-col overflow-clip bg-[linear-gradient(160deg,#1a1150,#45091f_45%,#7a082e)]">
      {/* Lueurs douces dans les coins, comme sur la page de connexion */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-navy/50 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -left-24 size-[28rem] rounded-full bg-accent/15 blur-3xl"
      />

      {/* Quelques tuiles de verre flottantes */}
      <span
        aria-hidden
        className="app-side anim-bubble pointer-events-none absolute left-[7%] top-[14%] size-20 rotate-6 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm max-xl:hidden"
        style={{ "--d": "400ms", "--float": "9s" } as React.CSSProperties}
      />
      <span
        aria-hidden
        className="app-side anim-bubble pointer-events-none absolute bottom-[16%] right-[6%] size-14 -rotate-6 rounded-2xl bg-gradient-to-br from-accent/70 to-brand/50 max-xl:hidden"
        style={{ "--d": "700ms", "--float": "11s" } as React.CSSProperties}
      />
      <span
        aria-hidden
        className="app-side anim-bubble pointer-events-none absolute right-[4%] top-[10%] size-10 rotate-12 rounded-xl bg-cream/25 max-xl:hidden"
        style={{ "--d": "1000ms", "--float": "8s" } as React.CSSProperties}
      />

      {/* Grand écran, à gauche en haut : mes tickets, puis le calendrier.
          Lus au moment de la requête → <Suspense>. */}
      <div className="app-side fixed left-10 top-8 z-10 hidden w-72 flex-col gap-4 xl:flex">
        <Suspense fallback={<div aria-hidden className="h-[5.5rem]" />}>
          <SideTicketsForMe />
        </Suspense>
        <Suspense fallback={<SideCalendar />}>
          <SideCalendarWithEvents />
        </Suspense>
      </div>

      {/* Colonne centrale, largeur "téléphone" même sur grand écran */}
      <div className="app-column relative z-10 mx-auto w-full max-w-lg flex-1 px-4 pb-32 pt-8 max-lg:pt-0 max-sm:pb-4">
        {/* Téléphone et tablette : la barre du haut (ma photo, mon nom, le guide) */}
        <Suspense fallback={<div aria-hidden className="h-8 lg:hidden" />}>
          <MemberTopBar />
        </Suspense>
        {children}
      </div>

      {/* Les membres du club : qui est en ligne, et le bouton pour les suivre.
          La liste est lue au moment de la requête → <Suspense> obligatoire. */}
      <Suspense
        fallback={
          <SideMembersFallback className="app-side fixed right-10 top-1/2 z-10 hidden -translate-y-1/2 xl:block" />
        }
      >
        <SideMembers className="app-side fixed right-10 top-1/2 z-10 hidden -translate-y-1/2 xl:block" />
      </Suspense>

      {/* La barre du bas lit l'adresse de la page : obligatoire dans un <Suspense>. */}
      <Suspense fallback={null}>
        <BottomNavWithGuide />
      </Suspense>

      {/* Le bouton rond en bas à droite : discuter avec le coach. */}
      <Suspense fallback={null}>
        <CoachChat />
      </Suspense>

      {/* Un appel entrant (membre, salle privée, direct d'un événement) : la fenêtre qui sonne */}
      <IncomingCall />
      {/* Proposer d'allumer les notifications du téléphone (comme WhatsApp) */}
      <PushPrompt audience="member" />

      {/* Dit au serveur que je suis en ligne (rien ne s'affiche). */}
      <PresencePing />
    </div>
  );
}

/** Grand écran : mon solde de tickets (en haut à gauche). */
async function SideTicketsForMe() {
  const user = await getCurrentUser();
  if (!user) return null;
  const [wallet, profile] = await Promise.all([
    getWallet(user.id),
    prisma.profile.findUnique({ where: { userId: user.id }, select: { role: true } }),
  ]);
  if (!wallet) return null;
  return <SideTickets initial={wallet.total} title={titleText(profile?.role, wallet.planId)} className="anim-rise" />;
}

/** La barre du bas, avec les étapes du guide (le « ? » du menu « + »). */
async function BottomNavWithGuide() {
  // Lu au moment de la requête (pas pendant le build : la base n'est pas là).
  await connection();
  return <BottomNav guideSteps={await getGuideSteps()} />;
}
