CREATE TABLE "DraftBatch" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "contentSetId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "fileBytes" BYTEA,
    "mime" TEXT NOT NULL DEFAULT '',
    "proposals" JSONB NOT NULL DEFAULT '[]',
    "error" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DraftBatch_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DraftBatch_contentSetId_createdAt_idx" ON "DraftBatch"("contentSetId", "createdAt");
ALTER TABLE "DraftBatch" ADD CONSTRAINT "DraftBatch_contentSetId_fkey" FOREIGN KEY ("contentSetId") REFERENCES "ContentSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
