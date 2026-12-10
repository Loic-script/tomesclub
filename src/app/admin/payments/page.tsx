import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { markAdminTabRead } from "@/lib/admin-notifications";
import { listCoursePayments } from "@/lib/course-purchases";
import { formatEventPrice } from "@/lib/event-price";
import { formatAriary } from "@/lib/lessons-shared";
import { asPayMethod } from "@/lib/payment-methods";
import { prisma } from "@/lib/prisma";
import { listPendingRooms } from "@/lib/private-rooms";
import { listTicketOrders } from "@/lib/tickets";
import { CheckIcon, WalletIcon } from "../admin-icons";
import { AdminHeader, delay, EmptyState, Panel, StatTile, timeAgo } from "../admin-ui";
import { PaymentList, type PaymentItem } from "./payment-list";

export const metadata: Metadata = { title: "Payments" };

// Page /admin/payments : tous les paiements MVola des membres, à vérifier puis confirmer.
// Tickets et abonnements (valider donne les tickets / l'abonnement), leçons premium,
// événements payants, salles privées (validées dans Rooms).
export default function AdminPaymentsPage() {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
      <AdminPayments />
    </Suspense>
  );
}

const nameOf = (user: { name: string; profile: { firstName: string; lastName: string } | null }) =>
  user.profile ? `${user.profile.firstName} ${user.profile.lastName}`.trim() : user.name;

async function AdminPayments() {
  await requireAdmin();
  // Ce menu est ouvert : sa pastille disparaît
  await markAdminTabRead("payments");

  const [orders, courses, events, rooms] = await Promise.all([
    listTicketOrders(80),
    listCoursePayments(80),
    prisma.eventResponse.findMany({
      where: {
        status: "registered",
        event: { isPaid: true },
        OR: [{ paymentRef: { not: null } }, { paymentProofId: { not: null } }, { paidAt: { not: null } }],
      },
      orderBy: { createdAt: "desc" },
      take: 80,
      select: {
        eventId: true,
        userId: true,
        paidAt: true,
        paymentMethod: true,
        paymentRef: true,
        paymentProofId: true,
        createdAt: true,
        event: { select: { title: true, isPaid: true, price: true, currency: true } },
        user: { select: { name: true, profile: { select: { firstName: true, lastName: true, photoType: true } } } },
      },
    }),
    listPendingRooms(),
  ]);

  const items: PaymentItem[] = [
    ...orders.map((o) => ({
      key: `tickets-${o.id}`,
      kind: "tickets" as const,
      status: o.status,
      memberId: o.member.id,
      memberName: o.member.name,
      hasPhoto: o.member.hasPhoto,
      context: o.label,
      amountLabel: formatAriary(o.amount),
      method: o.paymentMethod,
      reference: o.paymentRef,
      proofId: o.paymentProofId,
      when: timeAgo(o.createdAt),
      sortAt: o.createdAt.getTime(),
      orderId: o.id,
    })),
    ...courses.map((c) => ({
      key: `course-${c.id}`,
      kind: "course" as const,
      status: c.status === "paid" ? ("paid" as const) : c.status === "refused" ? ("refused" as const) : ("pending" as const),
      memberId: c.member.id,
      memberName: c.member.name,
      hasPhoto: c.member.hasPhoto,
      context: `Lessons · ${c.packLabel}`,
      amountLabel: formatAriary(c.amount),
      method: c.paymentMethod,
      reference: c.paymentRef,
      proofId: c.paymentProofId,
      when: timeAgo(c.createdAt),
      sortAt: c.createdAt.getTime(),
      purchaseId: c.id,
    })),
    ...events.map((e) => ({
      key: `event-${e.eventId}-${e.userId}`,
      kind: "event" as const,
      status: e.paidAt ? ("paid" as const) : ("pending" as const),
      memberId: e.userId,
      memberName: nameOf(e.user),
      hasPhoto: Boolean(e.user.profile?.photoType),
      context: `Event · ${e.event.title}`,
      amountLabel: formatEventPrice(e.event),
      method: asPayMethod(e.paymentMethod),
      reference: e.paymentRef,
      proofId: e.paymentProofId,
      when: timeAgo(e.createdAt),
      sortAt: e.createdAt.getTime(),
      eventId: e.eventId,
    })),
    ...rooms
      .filter((r) => r.paymentRef || r.paymentProofId || r.paymentAmount)
      .map((r) => ({
        key: `room-${r.id}`,
        kind: "room" as const,
        status: "pending" as const,
        memberId: r.hostId,
        memberName: r.hostName,
        hasPhoto: false,
        context: `Private room · ${r.name}`,
        amountLabel: r.paymentAmount ? formatAriary(r.paymentAmount) : "—",
        method: asPayMethod(r.paymentMethod),
        reference: r.paymentRef,
        proofId: r.paymentProofId,
        when: timeAgo(r.createdAt),
        sortAt: r.createdAt.getTime(),
      })),
  ].sort((a, b) => b.sortAt - a.sortAt);

  const toCheck = items.filter((i) => i.status === "pending");
  const history = items.filter((i) => i.status !== "pending").slice(0, 60);
  const paidCourses = courses.filter((c) => c.status === "paid");
  const paidOrders = orders.filter((o) => o.status === "paid");
  const income = paidCourses.reduce((sum, c) => sum + c.amount, 0) + paidOrders.reduce((sum, o) => sum + o.amount, 0);

  return (
    <>
      <AdminHeader
        eyebrow="MVola"
        title="Payments"
        subtitle="Check what members paid: tickets, plans, lessons, paid events and private rooms. Confirm when you find the money, or delete it."
      />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile
          label="To check"
          value={toCheck.length}
          hint="Waiting for you"
          icon={<WalletIcon />}
          tone="from-yellow-500 to-amber-600"
          live={toCheck.length > 0}
          style={delay(80)}
        />
        <StatTile
          label="Tickets and plans"
          value={paidOrders.length}
          hint="Confirmed purchases"
          icon={<CheckIcon className="size-5" />}
          tone="from-emerald-500 to-emerald-600"
          style={delay(140)}
        />
        <StatTile
          label="Income"
          value={formatAriary(income)}
          hint="Confirmed tickets, plans and lessons"
          icon={<WalletIcon />}
          tone="from-accent to-brand"
          style={delay(200)}
        />
      </div>

      <Panel title={`To check · ${toCheck.length}`} icon={<WalletIcon className="size-5" />} style={delay(240)} className="mb-6">
        {toCheck.length ? (
          <PaymentList items={toCheck} />
        ) : (
          <EmptyState icon={<CheckIcon className="size-6" />} title="Nothing to check" text="New payments from members appear here." />
        )}
      </Panel>

      <Panel title="History" icon={<CheckIcon className="size-5" />} style={delay(300)}>
        {history.length ? (
          <PaymentList items={history} />
        ) : (
          <EmptyState icon={<WalletIcon className="size-6" />} title="No payments yet" text="Confirmed and refused payments are kept here." />
        )}
      </Panel>
    </>
  );
}
