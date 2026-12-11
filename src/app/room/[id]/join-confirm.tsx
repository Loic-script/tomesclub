"use client";

import { useRouter } from "next/navigation";
import { TicketConfirmDialog } from "@/components/ticket-confirm-dialog";
import { TICKET_COSTS } from "@/lib/tickets-shared";
import { joinRoomAction } from "./actions";

// Avant d'entrer dans une salle publique : « Join this room? ».
// « Join the room » retire le ticket, puis la page se recharge et la vidéo s'ouvre.
// « Cancel » ramène à la liste des rooms, sans rien payer.
export function RoomJoinConfirm({
  roomId,
  title,
  balance,
  back,
}: {
  roomId: string;
  title: string;
  balance: number;
  back: string;
}) {
  const router = useRouter();

  return (
    <TicketConfirmDialog
      kind="Room"
      title="Join this room?"
      item={title}
      cost={TICKET_COSTS.roomJoin}
      balance={balance}
      note="You pay once for this room. If you leave, you can come back for free."
      confirmLabel="Join the room"
      onConfirm={async () => {
        const problem = await joinRoomAction(roomId);
        // Payé : la page se recharge et ouvre la salle (la fenêtre reste « Please wait... » jusque-là)
        if (!problem) router.refresh();
        return problem;
      }}
      onDone={() => {}}
      onClose={() => router.push(back)}
    />
  );
}
