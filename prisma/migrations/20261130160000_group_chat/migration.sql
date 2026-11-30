-- Le chat de groupe du club
CREATE TABLE "group_message" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "group_message_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "group_message_createdAt_idx" ON "group_message"("createdAt");
ALTER TABLE "group_message" ADD CONSTRAINT "group_message_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
