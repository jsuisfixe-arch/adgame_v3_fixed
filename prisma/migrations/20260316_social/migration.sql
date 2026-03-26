-- AdGame Pro — Migration : Social Posts + Auto Reply Config
-- Run: npx prisma migrate deploy

-- ENUMS
DO $$ BEGIN
  CREATE TYPE "SocialPostStatus" AS ENUM ('draft', 'scheduled', 'published', 'failed');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE "SocialNetwork" AS ENUM ('facebook', 'instagram', 'tiktok', 'linkedin', 'whatsapp');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- TABLE social_posts
CREATE TABLE IF NOT EXISTS "social_posts" (
  "id"              SERIAL PRIMARY KEY,
  "advertiserId"    INT NOT NULL REFERENCES "advertiser_profiles"("id") ON DELETE CASCADE,
  "network"         "SocialNetwork" NOT NULL,
  "status"          "SocialPostStatus" NOT NULL DEFAULT 'draft',
  "content"         TEXT NOT NULL,
  "imageUrl"        TEXT,
  "hashtags"        TEXT[] DEFAULT '{}',
  "originalPrompt"  TEXT,
  "scheduledAt"     TIMESTAMPTZ,
  "publishedAt"     TIMESTAMPTZ,
  "platformPostId"  VARCHAR(255),
  "platformUrl"     TEXT,
  "error"           TEXT,
  "likesCount"      INT NOT NULL DEFAULT 0,
  "commentsCount"   INT NOT NULL DEFAULT 0,
  "sharesCount"     INT NOT NULL DEFAULT 0,
  "reachCount"      INT NOT NULL DEFAULT 0,
  "mediaMetadata"   JSONB,
  "createdAt"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt"       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "idx_social_posts_advertiser" ON "social_posts"("advertiserId");
CREATE INDEX IF NOT EXISTS "idx_social_posts_status_scheduled" ON "social_posts"("status", "scheduledAt");

-- TABLE auto_reply_configs
CREATE TABLE IF NOT EXISTS "auto_reply_configs" (
  "id"                  SERIAL PRIMARY KEY,
  "advertiserId"        INT NOT NULL UNIQUE REFERENCES "advertiser_profiles"("id") ON DELETE CASCADE,
  -- Activation
  "whatsappEnabled"     BOOLEAN NOT NULL DEFAULT false,
  "messengerEnabled"    BOOLEAN NOT NULL DEFAULT false,
  "instagramDmEnabled"  BOOLEAN NOT NULL DEFAULT false,
  "instagramCmtEnabled" BOOLEAN NOT NULL DEFAULT false,
  "tiktokCmtEnabled"    BOOLEAN NOT NULL DEFAULT false,
  -- IA Persona
  "brandName"           TEXT NOT NULL DEFAULT '',
  "aiRole"              TEXT NOT NULL DEFAULT 'assistant virtuel',
  "aiMission"           TEXT NOT NULL DEFAULT '',
  "tone"                TEXT NOT NULL DEFAULT 'friendly',
  "language"            TEXT NOT NULL DEFAULT 'auto',
  -- Contact
  "phoneNumber"         TEXT NOT NULL DEFAULT '',
  "email"               TEXT NOT NULL DEFAULT '',
  "address"             TEXT NOT NULL DEFAULT '',
  "businessHours"       TEXT NOT NULL DEFAULT '',
  "escalationMessage"   TEXT NOT NULL DEFAULT 'Je transmets votre demande à notre équipe.',
  -- Contenu
  "websiteUrl"          TEXT NOT NULL DEFAULT '',
  "scrapedContent"      TEXT NOT NULL DEFAULT '',
  "customPricing"       TEXT NOT NULL DEFAULT '',
  "faqJson"             JSONB NOT NULL DEFAULT '[]',
  "customInstructions"  TEXT NOT NULL DEFAULT '',
  -- BYOK Tokens (chiffrés AES-256)
  "wabaPhoneNumberId"   TEXT,
  "wabaAccessToken"     TEXT,
  "whatsappVerifyToken" TEXT,
  "facebookPageToken"   TEXT,
  "facebookPageId"      TEXT,
  "instagramAccountId"  TEXT,
  "tiktokAccessToken"   TEXT,
  "tiktokOpenId"        TEXT,
  -- Key validation status
  "openaiKeyValid"      BOOLEAN NOT NULL DEFAULT false,
  "whatsappKeyValid"    BOOLEAN NOT NULL DEFAULT false,
  "facebookKeyValid"    BOOLEAN NOT NULL DEFAULT false,
  "tiktokKeyValid"      BOOLEAN NOT NULL DEFAULT false,
  "keysLastChecked"     TIMESTAMPTZ,
  "createdAt"           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt"           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
