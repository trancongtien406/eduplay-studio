ALTER TABLE "Organization" ADD COLUMN "retentionDays" INTEGER NOT NULL DEFAULT 365;
ALTER TABLE "Participant" ADD COLUMN "studentCode" TEXT;

CREATE TABLE "RefreshToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");
CREATE INDEX "RefreshToken_familyId_idx" ON "RefreshToken"("familyId");
CREATE INDEX "RefreshToken_userId_idx" ON "RefreshToken"("userId");
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ContentGrant" (
    "id" TEXT NOT NULL,
    "contentSetId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "canEdit" BOOLEAN NOT NULL DEFAULT true,
    "canPublish" BOOLEAN NOT NULL DEFAULT false,
    "canHost" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "ContentGrant_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ContentGrant_contentSetId_userId_key" ON "ContentGrant"("contentSetId", "userId");
ALTER TABLE "ContentGrant" ADD CONSTRAINT "ContentGrant_contentSetId_fkey" FOREIGN KEY ("contentSetId") REFERENCES "ContentSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ContentGrant" ADD CONSTRAINT "ContentGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ClassGroup" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClassGroup_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ClassGroup_organizationId_idx" ON "ClassGroup"("organizationId");
ALTER TABLE "ClassGroup" ADD CONSTRAINT "ClassGroup_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "RosterStudent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "internalCode" TEXT NOT NULL,
    CONSTRAINT "RosterStudent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RosterStudent_organizationId_internalCode_key" ON "RosterStudent"("organizationId", "internalCode");
CREATE INDEX "RosterStudent_classId_idx" ON "RosterStudent"("classId");
ALTER TABLE "RosterStudent" ADD CONSTRAINT "RosterStudent_classId_fkey" FOREIGN KEY ("classId") REFERENCES "ClassGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Assignment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "gameVersionId" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "deadlineAt" TIMESTAMP(3),
    "tokenHash" TEXT NOT NULL,
    "tokenEnc" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Assignment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Assignment_tokenHash_key" ON "Assignment"("tokenHash");
CREATE INDEX "Assignment_organizationId_createdAt_idx" ON "Assignment"("organizationId", "createdAt");
CREATE INDEX "Assignment_classId_idx" ON "Assignment"("classId");
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_classId_fkey" FOREIGN KEY ("classId") REFERENCES "ClassGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PracticeAttempt" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "studentCode" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '[]',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    CONSTRAINT "PracticeAttempt_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PracticeAttempt_assignmentId_studentCode_idx" ON "PracticeAttempt"("assignmentId", "studentCode");
ALTER TABLE "PracticeAttempt" ADD CONSTRAINT "PracticeAttempt_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
