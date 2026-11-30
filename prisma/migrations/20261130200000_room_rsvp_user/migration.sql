-- « Je participe » : lié au compte du membre (supprimé avec lui)
DELETE FROM "room_rsvp" WHERE "userId" NOT IN (SELECT "id" FROM "user");
ALTER TABLE "room_rsvp" ADD CONSTRAINT "room_rsvp_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
