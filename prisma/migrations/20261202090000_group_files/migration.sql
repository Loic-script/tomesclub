-- Message de groupe : un fichier joint (photo, vidéo, document…)
ALTER TABLE "group_message" ADD COLUMN "fileName" TEXT,
ADD COLUMN "fileMime" TEXT,
ADD COLUMN "fileSize" INTEGER,
ADD COLUMN "fileKind" TEXT;
