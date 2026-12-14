-- Les commentaires (très courts) sur les histoires du podcast.
CREATE TABLE "story_comment" (
    "id" TEXT NOT NULL,
    "storyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "story_comment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "story_comment_storyId_createdAt_idx" ON "story_comment"("storyId", "createdAt");
CREATE INDEX "story_comment_userId_idx" ON "story_comment"("userId");
ALTER TABLE "story_comment" ADD CONSTRAINT "story_comment_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "story"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "story_comment" ADD CONSTRAINT "story_comment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
