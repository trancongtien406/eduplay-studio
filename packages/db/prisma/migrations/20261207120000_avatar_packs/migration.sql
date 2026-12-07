ALTER TABLE "Organization" ADD COLUMN "enabledAvatarPacks" JSONB NOT NULL DEFAULT '["avatar-pack-cartoon"]';
ALTER TABLE "Session" ADD COLUMN "enabledAvatarPacks" JSONB NOT NULL DEFAULT '["avatar-pack-cartoon"]';
ALTER TABLE "Participant" ADD COLUMN "avatarId" TEXT;
