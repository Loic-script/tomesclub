-- Salles programmées : la date de début, les rappels envoyés, et « je participe »
ALTER TABLE "room" ADD COLUMN "scheduledFor" TIMESTAMP(3);
ALTER TABLE "room" ADD COLUMN "soonNotifiedAt" TIMESTAMP(3);
ALTER TABLE "room" ADD COLUMN "startNotifiedAt" TIMESTAMP(3);

CREATE TABLE "room_rsvp" (
    "roomId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "room_rsvp_pkey" PRIMARY KEY ("roomId","userId")
);
CREATE INDEX "room_rsvp_userId_idx" ON "room_rsvp"("userId");
ALTER TABLE "room_rsvp" ADD CONSTRAINT "room_rsvp_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "room"("id") ON DELETE CASCADE ON UPDATE CASCADE;
