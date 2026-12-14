-- Storytelling (menu « Podcast ») : les histoires audio des membres, le son (à part), et les réactions.

CREATE TABLE "story" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "durationSec" INTEGER NOT NULL,
    "peaks" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "story_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "story_createdAt_idx" ON "story"("createdAt");
CREATE INDEX "story_userId_createdAt_idx" ON "story"("userId", "createdAt");
ALTER TABLE "story" ADD CONSTRAINT "story_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "story_audio" (
    "storyId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "story_audio_pkey" PRIMARY KEY ("storyId")
);
-- Le son est déjà compressé : on le garde tel quel, pour lire vite un seul morceau (avancer dans l'histoire).
ALTER TABLE "story_audio" ALTER COLUMN "data" SET STORAGE EXTERNAL;
ALTER TABLE "story_audio" ADD CONSTRAINT "story_audio_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "story"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "story_reaction" (
    "storyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "story_reaction_pkey" PRIMARY KEY ("storyId","userId")
);
CREATE INDEX "story_reaction_userId_idx" ON "story_reaction"("userId");
ALTER TABLE "story_reaction" ADD CONSTRAINT "story_reaction_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "story"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "story_reaction" ADD CONSTRAINT "story_reaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
