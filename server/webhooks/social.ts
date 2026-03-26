/**
 * AdGame Pro — Social Webhooks
 * GET/POST /api/webhook/meta     → Messenger + Instagram
 * POST     /api/webhook/tiktok  → TikTok commentaires
 * GET/POST /api/webhook/whatsapp → WhatsApp Business
 * POST     /api/webhook/whatsapp/twilio → Twilio WhatsApp
 */

import { Router, Request, Response } from "express";
import crypto from "crypto";
import {
  handleAutoReply,
  resolveAdvertiserByRecipient,
  parseMetaMessengerWebhook,
  parseInstagramWebhook,
  parseTikTokCommentWebhook,
  parseWhatsAppWebhook,
  parseTwilioWhatsAppWebhook,
} from "../services/autoReplyService";
import { getDecryptedKey } from "../services/byokManager";
import prisma from "../prisma";

const router = Router();

// ─────────────────────────────────────────────
// SECURITY FIX: Vérification signature Meta X-Hub-Signature-256
// Empêche les faux webhooks de déclencher des réponses IA aux frais
// de l'annonceur. Utilise FACEBOOK_APP_SECRET (secret de l'app Meta,
// différent du Page Token). Configurer dans le Dashboard Meta → App Settings.
// ─────────────────────────────────────────────
function verifyMetaSignature(req: Request): boolean {
  const appSecret = process.env.FACEBOOK_APP_SECRET;
  // Si le secret n'est pas configuré en prod, on rejette par défaut.
  // En dev (NODE_ENV != production), on laisse passer avec un warning.
  if (!appSecret) {
    if (process.env.NODE_ENV === "production") {
      console.error("[Webhook] FACEBOOK_APP_SECRET not set — rejecting request");
      return false;
    }
    console.warn("[Webhook] FACEBOOK_APP_SECRET not set — skipping signature check (dev mode)");
    return true;
  }
  const sig = req.headers["x-hub-signature-256"] as string | undefined;
  if (!sig) return false;
  const body = typeof req.body === "string"
    ? req.body
    : JSON.stringify(req.body);
  const expected = "sha256=" + crypto
    .createHmac("sha256", appSecret)
    .update(body)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}

// SECURITY FIX: Vérification signature TikTok
// TikTok signe ses webhooks avec TIKTOK_APP_SECRET via HMAC-SHA256.
function verifyTikTokSignature(req: Request): boolean {
  const appSecret = process.env.TIKTOK_APP_SECRET;
  if (!appSecret) {
    if (process.env.NODE_ENV === "production") {
      console.error("[Webhook] TIKTOK_APP_SECRET not set — rejecting request");
      return false;
    }
    console.warn("[Webhook] TIKTOK_APP_SECRET not set — skipping signature check (dev mode)");
    return true;
  }
  const sig = req.headers["x-tiktok-signature"] as string | undefined;
  if (!sig) return false;
  const body = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
  const expected = "sha256=" + crypto
    .createHmac("sha256", appSecret)
    .update(body)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}

// ─────────────────────────────────────────────
// Helper : résoudre le verify token de l'annonceur
// ─────────────────────────────────────────────

async function getVerifyToken(recipientId: string): Promise<string> {
  const advertiser = await resolveAdvertiserByRecipient(recipientId);
  if (advertiser) {
    const token = await getDecryptedKey(advertiser.id, "whatsappVerifyToken");
    if (token) return token;
  }
  return process.env.WABA_WEBHOOK_VERIFY_TOKEN ?? "adgame_verify";
}

// ─────────────────────────────────────────────
// META — Messenger + Instagram
// ─────────────────────────────────────────────

router.get("/meta", async (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"] as string;
  const challenge = req.query["hub.challenge"];

  // Vérifier avec le token de la première config active
  const config = await prisma.autoReplyConfig.findFirst({ where: { messengerEnabled: true } });
  const verifyToken = config?.whatsappVerifyToken ?? process.env.WABA_WEBHOOK_VERIFY_TOKEN ?? "adgame_verify";

  if (mode === "subscribe" && token === verifyToken) {
    console.log("[Webhook] Meta verification OK");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

router.post("/meta", async (req: Request, res: Response) => {
  // SECURITY FIX: Vérifier la signature avant l'ACK pour rejeter les faux webhooks
  if (!verifyMetaSignature(req)) {
    console.warn("[Webhook] Meta: invalid signature rejected");
    return res.sendStatus(403);
  }
  res.sendStatus(200); // ACK immédiat (<5s requis par Meta)

  try {
    const body = req.body as Record<string, unknown>;
    const objectType = body.object as string;

    if (objectType === "page") {
      // Messenger
      const message = parseMetaMessengerWebhook(body);
      if (!message?.text) return;

      const entry = (body.entry as Record<string, unknown>[])?.[0];
      const recipientId = (entry?.id as string) ?? message.recipientId;
      const advertiser = await resolveAdvertiserByRecipient(recipientId);
      if (!advertiser) return;

      await handleAutoReply(message, advertiser.id);
    } else if (objectType === "instagram") {
      // Instagram DM ou commentaire
      const message = parseInstagramWebhook(body);
      if (!message?.text) return;

      const advertiser = await resolveAdvertiserByRecipient(message.recipientId);
      if (!advertiser) return;

      await handleAutoReply(message, advertiser.id);
    }
  } catch (err) {
    console.error("[Webhook] Meta error:", err);
  }
});

// ─────────────────────────────────────────────
// WHATSAPP BUSINESS API (Meta WABA)
// ─────────────────────────────────────────────

router.get("/whatsapp", async (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"] as string;
  const challenge = req.query["hub.challenge"];

  const verifyToken = await getVerifyToken("");
  if (mode === "subscribe" && token === verifyToken) {
    console.log("[Webhook] WhatsApp verification OK");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

router.post("/whatsapp", async (req: Request, res: Response) => {
  // SECURITY FIX: WhatsApp utilise la même signature Meta X-Hub-Signature-256
  if (!verifyMetaSignature(req)) {
    console.warn("[Webhook] WhatsApp: invalid signature rejected");
    return res.sendStatus(403);
  }
  res.sendStatus(200);

  try {
    const body = req.body as Record<string, unknown>;
    if (body.object !== "whatsapp_business_account") return;

    const message = parseWhatsAppWebhook(body);
    if (!message?.text) return;

    const advertiser = await resolveAdvertiserByRecipient(message.recipientId);
    if (!advertiser) return;

    await handleAutoReply(message, advertiser.id);
  } catch (err) {
    console.error("[Webhook] WhatsApp error:", err);
  }
});

// Twilio WhatsApp fallback
router.post("/whatsapp/twilio", async (req: Request, res: Response) => {
  res.status(200).type("text/xml").send("<Response/>");

  try {
    const message = parseTwilioWhatsAppWebhook(req.body as Record<string, string>);
    if (!message?.text) return;

    const advertiser = await resolveAdvertiserByRecipient(message.recipientId);
    if (!advertiser) return;

    await handleAutoReply(message, advertiser.id);
  } catch (err) {
    console.error("[Webhook] Twilio WhatsApp error:", err);
  }
});

// ─────────────────────────────────────────────
// TIKTOK — Commentaires
// ─────────────────────────────────────────────

router.post("/tiktok", async (req: Request, res: Response) => {
  // SECURITY FIX: Vérifier la signature TikTok
  if (!verifyTikTokSignature(req)) {
    console.warn("[Webhook] TikTok: invalid signature rejected");
    return res.sendStatus(403);
  }
  res.sendStatus(200);

  try {
    const body = req.body as Record<string, unknown>;
    const message = parseTikTokCommentWebhook(body);
    if (!message?.text) return;

    const advertiser = await resolveAdvertiserByRecipient(message.recipientId);
    if (!advertiser) return;

    await handleAutoReply(message, advertiser.id);
  } catch (err) {
    console.error("[Webhook] TikTok error:", err);
  }
});

export default router;
