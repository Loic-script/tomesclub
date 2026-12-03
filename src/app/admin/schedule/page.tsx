import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { markAdminTabRead } from "@/lib/admin-notifications";
import { DEFAULT_COACH, listBookings, listCoaches, listInvoices, openHoursOf } from "@/lib/schedule";
import { FORMATS } from "@/lib/schedule-shared";
import { CalendarIcon, CheckIcon, ClockIcon, WalletIcon } from "../admin-icons";
import { AdminHeader, delay, Panel, StatTile } from "../admin-ui";
import { BookingList, InvoiceList } from "./booking-lists";
import { CoachBar } from "./coach-bar";
import { ScheduleBoard } from "./schedule-board";

export const metadata: Metadata = { title: "Schedule" };

// Page /admin/schedule : l'emploi du temps de la page « Réserver » du site misterrindra.mg.
// Les coachs, leurs créneaux ouverts (grille de la semaine), les réservations et les factures pro forma.
export default function AdminSchedulePage({ searchParams }: PageProps<"/admin/schedule">) {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
      <AdminSchedule searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminSchedule({ searchParams }: { searchParams: PageProps<"/admin/schedule">["searchParams"] }) {
  await requireAdmin();
  // Ce menu est ouvert : sa pastille disparaît
  await markAdminTabRead("schedule");
  const params = await searchParams;
  const coaches = await listCoaches();
  const wanted = typeof params.coach === "string" ? params.coach : DEFAULT_COACH;
  const coach = coaches.find((c) => c.id === wanted) ?? coaches[0];
  const format = typeof params.format === "string" && FORMATS.some((f) => f.name === params.format) ? params.format : FORMATS[0].name;

  if (!coach) {
    return (
      <>
        <AdminHeader eyebrow="Website · misterrindra.mg" title="Schedule" subtitle="Add a first coach to start." />
        <Panel title="Coaches">
          <CoachBar coaches={[]} current={{ id: "", name: "", active: true }} />
        </Panel>
      </>
    );
  }

  const [open, bookings, invoices] = await Promise.all([openHoursOf(coach.id), listBookings(coach.id), listInvoices()]);
  const active = bookings.filter((b) => b.status === "active");
  const coachInvoices = invoices.filter((i) => !i.coachId || i.coachId === coach.id);

  return (
    <>
      <AdminHeader
        eyebrow="Website · misterrindra.mg"
        title="Schedule"
        subtitle="The booking page of the website: open or close the hours of each coach (for all formats), see who booked, and read the invoices."
      />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile label="Active bookings" value={active.length} hint={`For ${coach.name}`} icon={<CheckIcon className="size-5" />} tone="from-[#e9c46a] to-amber-600" style={delay(80)} />
        <StatTile label="Open hours" value={open.length} hint="Every week, for all formats" icon={<ClockIcon />} tone="from-emerald-500 to-emerald-600" style={delay(140)} />
        <StatTile label="Invoices" value={coachInvoices.length} hint="Pro forma, downloaded" icon={<WalletIcon />} tone="from-accent to-brand" style={delay(200)} />
      </div>

      <Panel title="Coaches" icon={<CalendarIcon className="size-5" />} style={delay(240)} className="mb-6">
        <CoachBar coaches={coaches} current={coach} />
      </Panel>

      <Panel title={`Weekly schedule · ${coach.name}`} icon={<ClockIcon className="size-5" />} style={delay(280)} className="mb-6">
        <ScheduleBoard key={coach.id} coachId={coach.id} format={format} open={open} bookings={active} />
      </Panel>

      <Panel title={`Bookings · ${coach.name}`} icon={<CheckIcon className="size-5" />} style={delay(320)} className="mb-6">
        <BookingList bookings={bookings} invoices={invoices} />
      </Panel>

      <Panel title="Invoices" icon={<WalletIcon className="size-5" />} style={delay(360)}>
        <InvoiceList invoices={coachInvoices} />
      </Panel>
    </>
  );
}
