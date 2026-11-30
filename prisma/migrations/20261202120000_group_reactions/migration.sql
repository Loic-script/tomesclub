-- Message de groupe : réactions, et jusqu'où chacun a lu (pastille rouge)
CREATE TABLE "group_reaction" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "reader" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "group_reaction_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "group_read" (
    "reader" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "group_read_pkey" PRIMARY KEY ("reader")
);

CREATE UNIQUE INDEX "group_reaction_messageId_reader_key" ON "group_reaction"("messageId", "reader");

ALTER TABLE "group_reaction" ADD CONSTRAINT "group_reaction_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "group_message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
