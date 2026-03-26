/**
 * AdGame Pro — BYOK Key Manager
 * ─────────────────────────────────────────────────────────────
 * Gère le chiffrement AES-256, la validation et le statut
 * de toutes les clés API fournies par l'annonceur :
 *   • OpenAI (génération contenu + images)
 *   • WhatsApp Business API (Meta WABA)
 *   • Facebook Page Token (Messenger + Instagram)
 *   • TikTok for Business
 *
 * Chaque clé est :
 *  1. Chiffrée avant stockage en DB
 *  2. Testée contre l'API réelle pour valider
 *  3. Son statut (valid/invalid) est mis en cache 24h
 */

import crypto from "crypto";
import prisma from "../prisma";

// ─────────────────────────────────────────────
// Chiffrement AES-256-CBC
// ─────────────────────────────────────────────

// SECURITY FIX: Utilise ENCRYPTION_KEY dédiée (32 octets hex = 64 chars).
// Ne plus dériver la clé AES depuis SESSION_SECRET (entropie insuffisante).
// Générer avec : openssl rand -hex 32
function getEncKey(): Buffer {
  const hexKey = process.env.ENCRYPTION_KEY;
  if (hexKey && hexKey.length === 64) {
    return Buffer.from(hexKey, "hex");
  }
  // Fallback dev uniquement
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "[SECURITY] ENCRYPTION_KEY must be set in production. " +
      "Generate with: openssl rand -hex 32"
    );
  }
  console.warn(
    "[BYOK] ENCRYPTION_KEY not set — using dev fallback. " +
    "Add ENCRYPTION_KEY=$(openssl rand -hex 32) to your .env"
  );
  return Buffer.from("adgame-dev-enc-key-change-".padEnd(32, "0"), "utf8");
}

export function encryptKey(plaintext: string): string {
  if (!plaintext) return "";
  try {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv("aes-256-cbc", getEncKey(), iv);
    const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    return `${iv.toString("hex")}:${enc.toString("hex")}`;
  } catch {
    return plaintext; // fallback plain si erreur
  }
}

export function decryptKey(stored: string): string {
  if (!stored) return "";
  try {
    if (!stored.includes(":")) return stored; // déjà en clair (legacy)
    const [ivHex, encHex] = stored.split(":");
    const iv = Buffer.from(ivHex, "hex");
    const enc = Buffer.from(encHex, "hex");
    const decipher = crypto.createDecipheriv("aes-256-cbc", getEncKey(), iv);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
  } catch {
    return stored;
  }
}

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

export interface BYOKKeys {
  openaiKey?: string;
  // WhatsApp
  wabaPhoneNumberId?: string;
  wabaAccessToken?: string;
  whatsappVerifyToken?: string;
  // Facebook + Instagram
  facebookPageToken?: string;
  facebookPageId?: string;
  instagramAccountId?: string;
  // TikTok
  tiktokAccessToken?: string;
  tiktokOpenId?: string;
}

export interface KeyStatus {
  key: string;
  label: string;
  icon: string;
  isSet: boolean;
  isValid: boolean | null; // null = non testé
  maskedValue: string;
  placeholder: string;
  helpText: string;
  docsUrl: string;
}

export interface BYOKStatus {
  openai: KeyStatus;
  whatsapp: KeyStatus;
  facebook: KeyStatus;
  instagram: KeyStatus;
  tiktok: KeyStatus;
  lastChecked: string | null;
}

// ─────────────────────────────────────────────
// Masquer une clé pour l'affichage
// ─────────────────────────────────────────────

export function maskKey(value: string | null | undefined): string {
  if (!value) return "";
  const decrypted = decryptKey(value);
  if (decrypted.length <= 8) return "••••••••";
  return decrypted.slice(0, 6) + "•".repeat(Math.min(decrypted.length - 8, 12)) + decrypted.slice(-4);
}

// ─────────────────────────────────────────────
// Récupérer le statut complet des clés
// ─────────────────────────────────────────────

export async function getBYOKStatus(advertiserId: number): Promise<BYOKStatus> {
  const profile = await prisma.advertiserProfile.findUnique({
    where: { id: advertiserId },
    select: { openaiKey: true },
  });
  const config = await prisma.autoReplyConfig.findUnique({
    where: { advertiserId },
  });

  return {
    openai: {
      key: "openaiKey",
      label: "OpenAI API Key",
      icon: "🤖",
      isSet: !!(profile?.openaiKey),
      isValid: config?.openaiKeyValid ?? null,
      maskedValue: maskKey(profile?.openaiKey),
      placeholder: "sk-proj-...",
      helpText: "Nécessaire pour la génération de contenu IA et les images DALL-E. Utilisez votre propre clé pour des coûts réduits.",
      docsUrl: "https://platform.openai.com/api-keys",
    },
    whatsapp: {
      key: "wabaAccessToken",
      label: "WhatsApp Business Token",
      icon: "💬",
      isSet: !!(config?.wabaAccessToken),
      isValid: config?.whatsappKeyValid ?? null,
      maskedValue: maskKey(config?.wabaAccessToken),
      placeholder: "EAAG... (Token Meta WABA)",
      helpText: "Token d'accès permanent de votre compte WhatsApp Business. Dashboard Meta → WhatsApp → Configuration.",
      docsUrl: "https://developers.facebook.com/docs/whatsapp/business-management-api",
    },
    facebook: {
      key: "facebookPageToken",
      label: "Facebook Page Token",
      icon: "📘",
      isSet: !!(config?.facebookPageToken),
      isValid: config?.facebookKeyValid ?? null,
      maskedValue: maskKey(config?.facebookPageToken),
      placeholder: "EAAG... (Token Page Facebook)",
      helpText: "Token d'accès de votre Page Facebook. Requis pour Messenger et la publication Facebook/Instagram.",
      docsUrl: "https://developers.facebook.com/docs/facebook-login/guides/access-tokens",
    },
    instagram: {
      key: "instagramAccountId",
      label: "Instagram Account ID",
      icon: "📸",
      isSet: !!(config?.instagramAccountId),
      isValid: config?.facebookKeyValid ?? null, // même token que Facebook
      maskedValue: config?.instagramAccountId ? `ID: ${config.instagramAccountId}` : "",
      placeholder: "17841xxxxxxxxx (IG Business Account ID)",
      helpText: "ID de votre compte Instagram Business lié à votre Page Facebook. Trouvez-le dans Meta Business Suite → Instagram.",
      docsUrl: "https://developers.facebook.com/docs/instagram-api",
    },
    tiktok: {
      key: "tiktokAccessToken",
      label: "TikTok for Business Token",
      icon: "🎵",
      isSet: !!(config?.tiktokAccessToken),
      isValid: config?.tiktokKeyValid ?? null,
      maskedValue: maskKey(config?.tiktokAccessToken),
      placeholder: "act.xxx... (TikTok Access Token)",
      helpText: "Token d'accès TikTok for Business. Créez une app sur TikTok Developer et autorisez les scopes video.upload et comment.list.",
      docsUrl: "https://developers.tiktok.com/doc/tiktok-api-v2-introduction",
    },
    lastChecked: config?.keysLastChecked?.toISOString() ?? null,
  };
}

// ─────────────────────────────────────────────
// Sauvegarder les clés (chiffrées)
// ─────────────────────────────────────────────

export async function saveBYOKKeys(advertiserId: number, keys: BYOKKeys): Promise<void> {
  // OpenAI → dans AdvertiserProfile
  if (keys.openaiKey !== undefined) {
    await prisma.advertiserProfile.update({
      where: { id: advertiserId },
      data: { openaiKey: keys.openaiKey ? encryptKey(keys.openaiKey) : null },
    });
  }

  // Tous les autres → dans AutoReplyConfig
  const configData: Record<string, unknown> = {};

  if (keys.wabaPhoneNumberId !== undefined) configData.wabaPhoneNumberId = keys.wabaPhoneNumberId;
  if (keys.wabaAccessToken !== undefined) configData.wabaAccessToken = keys.wabaAccessToken ? encryptKey(keys.wabaAccessToken) : null;
  if (keys.whatsappVerifyToken !== undefined) configData.whatsappVerifyToken = keys.whatsappVerifyToken;
  if (keys.facebookPageToken !== undefined) configData.facebookPageToken = keys.facebookPageToken ? encryptKey(keys.facebookPageToken) : null;
  if (keys.facebookPageId !== undefined) configData.facebookPageId = keys.facebookPageId;
  if (keys.instagramAccountId !== undefined) configData.instagramAccountId = keys.instagramAccountId;
  if (keys.tiktokAccessToken !== undefined) configData.tiktokAccessToken = keys.tiktokAccessToken ? encryptKey(keys.tiktokAccessToken) : null;
  if (keys.tiktokOpenId !== undefined) configData.tiktokOpenId = keys.tiktokOpenId;

  if (Object.keys(configData).length > 0) {
    await prisma.autoReplyConfig.upsert({
      where: { advertiserId },
      update: configData,
      create: { advertiserId, ...configData },
    });
  }
}

// ─────────────────────────────────────────────
// Récupérer une clé déchiffrée
// ─────────────────────────────────────────────

export async function getDecryptedKey(
  advertiserId: number,
  keyName: "openai" | "whatsapp" | "facebook" | "tiktok" | "wabaPhoneNumberId" | "facebookPageId" | "instagramAccountId" | "tiktokOpenId" | "whatsappVerifyToken"
): Promise<string | null> {
  const profile = await prisma.advertiserProfile.findUnique({
    where: { id: advertiserId },
    select: { openaiKey: true },
  });
  const config = await prisma.autoReplyConfig.findUnique({ where: { advertiserId } });

  switch (keyName) {
    case "openai":
      return profile?.openaiKey ? decryptKey(profile.openaiKey) : (process.env.OPENAI_API_KEY ?? null);
    case "whatsapp":
      return config?.wabaAccessToken ? decryptKey(config.wabaAccessToken) : (process.env.WABA_ACCESS_TOKEN ?? null);
    case "facebook":
      return config?.facebookPageToken ? decryptKey(config.facebookPageToken) : (process.env.FACEBOOK_ACCESS_TOKEN ?? null);
    case "tiktok":
      return config?.tiktokAccessToken ? decryptKey(config.tiktokAccessToken) : (process.env.TIKTOK_ACCESS_TOKEN ?? null);
    case "wabaPhoneNumberId":
      return config?.wabaPhoneNumberId ?? process.env.WABA_PHONE_NUMBER_ID ?? null;
    case "facebookPageId":
      return config?.facebookPageId ?? process.env.FACEBOOK_PAGE_ID ?? null;
    case "instagramAccountId":
      return config?.instagramAccountId ?? process.env.INSTAGRAM_ACCOUNT_ID ?? null;
    case "tiktokOpenId":
      return config?.tiktokOpenId ?? null;
    case "whatsappVerifyToken":
      return config?.whatsappVerifyToken ?? process.env.WABA_WEBHOOK_VERIFY_TOKEN ?? "adgame_verify";
    default:
      return null;
  }
}

// ─────────────────────────────────────────────
// Validation des clés contre les APIs réelles
// ─────────────────────────────────────────────

async function testOpenAIKey(apiKey: string): Promise<boolean> {
  try {
    const res = await fetch("https://api.openai.com/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    return res.ok;
  } catch { return false; }
}

async function testFacebookToken(token: string): Promise<boolean> {
  try {
    const res = await fetch(`https://graph.facebook.com/v18.0/me?access_token=${token}`);
    const data = await res.json() as Record<string, unknown>;
    return !!data["id"];
  } catch { return false; }
}

async function testWhatsAppToken(token: string, phoneNumberId: string): Promise<boolean> {
  if (!phoneNumberId) return false;
  try {
    const res = await fetch(
      `https://graph.facebook.com/v18.0/${phoneNumberId}?fields=display_phone_number&access_token=${token}`
    );
    const data = await res.json() as Record<string, unknown>;
    return !!data["display_phone_number"];
  } catch { return false; }
}

async function testTikTokToken(accessToken: string): Promise<boolean> {
  try {
    const res = await fetch("https://open.tiktokapis.com/v2/user/info/", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ fields: ["open_id", "display_name"] }),
    });
    const data = await res.json() as { data?: Record<string, unknown>; error?: Record<string, unknown> };
    return !data.error && !!data.data;
  } catch { return false; }
}

export async function validateAllKeys(advertiserId: number): Promise<BYOKStatus> {
  const profile = await prisma.advertiserProfile.findUnique({
    where: { id: advertiserId },
    select: { openaiKey: true },
  });
  const config = await prisma.autoReplyConfig.findUnique({ where: { advertiserId } });

  const openaiRaw = profile?.openaiKey ? decryptKey(profile.openaiKey) : (process.env.OPENAI_API_KEY ?? "");
  const fbRaw = config?.facebookPageToken ? decryptKey(config.facebookPageToken) : (process.env.FACEBOOK_ACCESS_TOKEN ?? "");
  const wabaRaw = config?.wabaAccessToken ? decryptKey(config.wabaAccessToken) : (process.env.WABA_ACCESS_TOKEN ?? "");
  const tiktokRaw = config?.tiktokAccessToken ? decryptKey(config.tiktokAccessToken) : (process.env.TIKTOK_ACCESS_TOKEN ?? "");
  const phoneId = config?.wabaPhoneNumberId ?? process.env.WABA_PHONE_NUMBER_ID ?? "";

  // Tests en parallèle
  const [openaiOk, fbOk, wabaOk, tiktokOk] = await Promise.all([
    openaiRaw.startsWith("sk-") ? testOpenAIKey(openaiRaw) : Promise.resolve(false),
    fbRaw ? testFacebookToken(fbRaw) : Promise.resolve(false),
    wabaRaw && phoneId ? testWhatsAppToken(wabaRaw, phoneId) : Promise.resolve(false),
    tiktokRaw ? testTikTokToken(tiktokRaw) : Promise.resolve(false),
  ]);

  // Mettre à jour les statuts en DB
  await prisma.autoReplyConfig.upsert({
    where: { advertiserId },
    update: {
      openaiKeyValid: openaiOk,
      facebookKeyValid: fbOk,
      whatsappKeyValid: wabaOk,
      tiktokKeyValid: tiktokOk,
      keysLastChecked: new Date(),
    },
    create: {
      advertiserId,
      openaiKeyValid: openaiOk,
      facebookKeyValid: fbOk,
      whatsappKeyValid: wabaOk,
      tiktokKeyValid: tiktokOk,
      keysLastChecked: new Date(),
    },
  });

  return getBYOKStatus(advertiserId);
}
