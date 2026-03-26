/**
 * AdGame Pro — Auto-Reply Service
 * Réponse automatique IA sur Messenger · Instagram · TikTok · WhatsApp
 * Utilise les clés BYOK de l'annonceur + le Prompt Engine de marque
 */

import prisma from "../prisma";
import { getDecryptedKey } from "./byokManager";

export type AutoReplyPlatform =
  | "messenger"
  | "instagram_dm"
  | "instagram_comment"
  | "tiktok_comment"
  | "whatsapp";

export interface IncomingPlatformMessage {
  platform: AutoReplyPlatform;
  senderId: string;
  senderName?: string;
  recipientId: string;
  messageId: string;
  text: string;
  timestamp: number;
  commentId?: string;
  postId?: string;
}

export interface AutoReplyResult {
  replied: boolean;
  response?: string;
  simulated?: boolean;
  error?: string;
}

// ─────────────────────────────────────────────
// Idempotence — éviter les doubles réponses
// ─────────────────────────────────────────────

const processedIds = new Set<string>();
function isAlreadyProcessed(messageId: string): boolean {
  if (processedIds.has(messageId)) return true;
  processedIds.add(messageId);
  if (processedIds.size > 10000) {
    // Purge mémoire
    const arr = Array.from(processedIds);
    arr.slice(0, 5000).forEach((id) => processedIds.delete(id));
  }
  return false;
}

// ─────────────────────────────────────────────
// Résoudre l'annonceur depuis l'ID de page/numéro
// ─────────────────────────────────────────────

export async function resolveAdvertiserByRecipient(
  recipientId: string
): Promise<{ id: number; businessName: string } | null> {
  // Chercher par wabaPhoneNumberId ou facebookPageId
  const config = await prisma.autoReplyConfig.findFirst({
    where: {
      OR: [
        { wabaPhoneNumberId: recipientId },
        { facebookPageId: recipientId },
      ],
    },
    include: { advertiser: { select: { id: true, businessName: true } } },
  });

  if (config) return { id: config.advertiser.id, businessName: config.advertiser.businessName };

  // Fallback single-tenant : premier profil validé
  const profile = await prisma.advertiserProfile.findFirst({
    where: { validationStatus: "approved" },
    orderBy: { id: "asc" },
    select: { id: true, businessName: true },
  });
  return profile ?? null;
}

// ─────────────────────────────────────────────
// Vérifier si l'auto-reply est activé
// ─────────────────────────────────────────────

async function isAutoReplyEnabled(
  advertiserId: number,
  platform: AutoReplyPlatform
): Promise<boolean> {
  const config = await prisma.autoReplyConfig.findUnique({ where: { advertiserId } });
  if (!config) return false;
  const map: Record<AutoReplyPlatform, boolean> = {
    messenger: config.messengerEnabled,
    instagram_dm: config.instagramDmEnabled,
    instagram_comment: config.instagramCmtEnabled,
    tiktok_comment: config.tiktokCmtEnabled,
    whatsapp: config.whatsappEnabled,
  };
  return map[platform] ?? false;
}

// ─────────────────────────────────────────────
// Prompt Engine — construire le système prompt
// ─────────────────────────────────────────────

const promptCache = new Map<string, { text: string; at: number }>();

async function buildSystemPrompt(
  advertiserId: number,
  platform: AutoReplyPlatform
): Promise<string> {
  const cacheKey = `${advertiserId}:${platform}`;
  const cached = promptCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 3_600_000) return cached.text;

  const config = await prisma.autoReplyConfig.findUnique({ where: { advertiserId } });
  const profile = await prisma.advertiserProfile.findUnique({
    where: { id: advertiserId },
    select: { businessName: true, businessType: true, phone: true, website: true, description: true },
  });

  const brandName = config?.brandName || profile?.businessName || "Notre entreprise";
  const sector = profile?.businessType || "commerce";

  const toneMap: Record<string, string> = {
    formal: "professionnel et formel",
    friendly: "chaleureux et accessible",
    dynamic: "dynamique et enthousiaste",
    luxury: "élégant et haut de gamme",
  };

  const channelRules: Record<AutoReplyPlatform, string> = {
    messenger: "RÈGLES MESSENGER: Réponses de 2-4 phrases. Ton conversationnel. Proposer de continuer avec un agent si complexe.",
    instagram_dm: "RÈGLES INSTAGRAM DM: 2-3 phrases. Ton décontracté mais professionnel. Émojis avec modération.",
    instagram_comment: "RÈGLES COMMENTAIRE INSTAGRAM: 1 PHRASE MAXIMUM. Court, positif. Si question commerciale → 'Envoyez-nous un message privé 📩'.",
    tiktok_comment: "RÈGLES TIKTOK: 1 phrase ≤ 150 caractères. Dynamique. Émojis ok. Jamais de prix en commentaire public.",
    whatsapp: "RÈGLES WHATSAPP: 2-4 phrases max. Aéré, lisible sur mobile. Proposer rappel pour sujets complexes.",
  };

  const faqItems = Array.isArray(config?.faqJson)
    ? (config.faqJson as Array<{ question: string; answer: string }>)
    : [];

  const sections: string[] = [
    `# IDENTITÉ\nTu es ${config?.aiRole || "l'assistant virtuel"} de **${brandName}** (${sector}).\nTon: ${toneMap[config?.tone ?? "friendly"] ?? "chaleureux"}.`,
    config?.aiMission ? `# MISSION\n${config.aiMission}` : "",
    `# COMPORTEMENT\n- Représente fidèlement ${brandName}\n- Ne fais jamais de promesses contractuelles\n- Si tu ne sais pas: "${config?.escalationMessage || "Je transmets à notre équipe."}"\n- Ne divulgue jamais les données d'autres clients`,
    config?.scrapedContent
      ? `# CONTENU SITE WEB\n${config.scrapedContent.slice(0, 2000)}`
      : profile?.description ? `# DESCRIPTION\n${profile.description}` : "",
    config?.customPricing ? `# TARIFS\n${config.customPricing}` : "",
    faqItems.length > 0
      ? `# FAQ\n${faqItems.map((f) => `Q: ${f.question}\nR: ${f.answer}`).join("\n")}`
      : "",
    [
      config?.phoneNumber && `📞 ${config.phoneNumber}`,
      config?.email && `📧 ${config.email}`,
      config?.address && `📍 ${config.address}`,
      config?.businessHours && `🕐 ${config.businessHours}`,
      profile?.website && `🌐 ${profile.website}`,
    ].filter(Boolean).join("\n"),
    config?.customInstructions ? `# INSTRUCTIONS SPÉCIALES\n${config.customInstructions}` : "",
    channelRules[platform],
    `# LANGUE\n${config?.language === "auto"
      ? "Détecte automatiquement la langue du client et réponds dans la MÊME langue. Langues supportées: français, arabe, darija, tunisien, algérien, anglais."
      : `Réponds TOUJOURS en ${config?.language || "français"}.`}`,
  ].filter(Boolean);

  const prompt = sections.join("\n\n");
  promptCache.set(cacheKey, { text: prompt, at: Date.now() });
  return prompt;
}

export function clearAutoReplyCache(advertiserId: number) {
  for (const key of promptCache.keys()) {
    if (key.startsWith(`${advertiserId}:`)) promptCache.delete(key);
  }
}

// ─────────────────────────────────────────────
// Génération de réponse IA
// ─────────────────────────────────────────────

async function generateAIReply(
  advertiserId: number,
  message: IncomingPlatformMessage
): Promise<string> {
  const systemPrompt = await buildSystemPrompt(advertiserId, message.platform);
  const apiKey = await getDecryptedKey(advertiserId, "openai");

  if (apiKey?.startsWith("sk-")) {
    try {
      const maxTokens = message.platform.includes("comment") ? 80 : 200;
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: message.text },
          ],
          max_tokens: maxTokens,
          temperature: 0.7,
        }),
      });
      if (res.ok) {
        const data = await res.json() as { choices: Array<{ message: { content: string } }> };
        const reply = data.choices[0]?.message?.content?.trim();
        if (reply) return reply;
      }
    } catch (err) {
      console.error("[AutoReply] OpenAI error:", err);
    }
  }

  // Fallback sans IA
  const config = await prisma.autoReplyConfig.findUnique({ where: { advertiserId } });
  const brandName = config?.brandName || "Notre équipe";
  const fallbacks: Record<AutoReplyPlatform, string> = {
    messenger: `Merci pour votre message ! ${brandName} vous répond très vite 😊`,
    instagram_dm: `Merci ! On revient vers vous rapidement ✨`,
    instagram_comment: `Merci ! Envoyez-nous un DM 📩`,
    tiktok_comment: `Merci 🙏 DM pour plus d'infos`,
    whatsapp: `Bonjour ! Merci de contacter ${brandName}. Notre équipe vous répondra bientôt.`,
  };
  return fallbacks[message.platform];
}

// ─────────────────────────────────────────────
// Envoi de la réponse via les APIs
// ─────────────────────────────────────────────

async function sendMessengerReply(
  advertiserId: number,
  senderId: string,
  reply: string
): Promise<boolean> {
  const token = await getDecryptedKey(advertiserId, "facebook");
  if (!token) return false;
  try {
    const res = await fetch("https://graph.facebook.com/v18.0/me/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        recipient: { id: senderId },
        message: { text: reply },
        messaging_type: "RESPONSE",
      }),
    });
    return res.ok;
  } catch { return false; }
}

async function sendInstagramDMReply(
  advertiserId: number,
  senderId: string,
  reply: string
): Promise<boolean> {
  const token = await getDecryptedKey(advertiserId, "facebook");
  const igAccountId = await getDecryptedKey(advertiserId, "instagramAccountId");
  if (!token) return false;
  try {
    const endpoint = igAccountId
      ? `https://graph.facebook.com/v18.0/${igAccountId}/messages`
      : "https://graph.facebook.com/v18.0/me/messages";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ recipient: { id: senderId }, message: { text: reply } }),
    });
    return res.ok;
  } catch { return false; }
}

async function replyToInstagramComment(
  advertiserId: number,
  commentId: string,
  reply: string
): Promise<boolean> {
  const token = await getDecryptedKey(advertiserId, "facebook");
  if (!token || !commentId) return false;
  try {
    const res = await fetch(`https://graph.facebook.com/v18.0/${commentId}/replies`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: reply }),
    });
    return res.ok;
  } catch { return false; }
}

async function replyToTikTokComment(
  advertiserId: number,
  videoId: string,
  commentId: string,
  reply: string
): Promise<boolean> {
  const token = await getDecryptedKey(advertiserId, "tiktok");
  if (!token || !videoId || !commentId) return false;
  try {
    const res = await fetch("https://open.tiktokapis.com/v2/comment/reply/", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        video_id: videoId,
        parent_comment_id: commentId,
        text: reply.slice(0, 150),
      }),
    });
    return res.ok;
  } catch { return false; }
}

async function sendWhatsAppReply(
  advertiserId: number,
  to: string,
  reply: string
): Promise<boolean> {
  const token = await getDecryptedKey(advertiserId, "whatsapp");
  const phoneId = await getDecryptedKey(advertiserId, "wabaPhoneNumberId");
  if (!token) return false;

  // Meta WABA
  if (phoneId) {
    try {
      const res = await fetch(`https://graph.facebook.com/v18.0/${phoneId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: to.replace(/^\+/, "").replace(/\s/g, ""),
          type: "text",
          text: { body: reply },
        }),
      });
      if (res.ok) return true;
    } catch { /* fallback Twilio */ }
  }

  // Fallback Twilio WhatsApp
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioPhone = process.env.TWILIO_PHONE_NUMBER;
  if (twilioSid?.startsWith("AC") && twilioToken && twilioPhone) {
    try {
      const { default: twilio } = await import("twilio") as { default: (s: string, t: string) => { messages: { create: (p: Record<string, string>) => Promise<unknown> } } };
      const client = twilio(twilioSid, twilioToken);
      await client.messages.create({
        from: `whatsapp:${twilioPhone}`,
        to: `whatsapp:${to}`,
        body: reply,
      });
      return true;
    } catch { /* simulation */ }
  }

  // Simulation
  console.log(`[AutoReply] WhatsApp simulated → ${to}: ${reply.slice(0, 60)}`);
  return false;
}

// ─────────────────────────────────────────────
// Point d'entrée principal
// ─────────────────────────────────────────────

export async function handleAutoReply(
  message: IncomingPlatformMessage,
  advertiserId: number
): Promise<AutoReplyResult> {
  // Idempotence
  if (isAlreadyProcessed(message.messageId)) {
    return { replied: false, error: "already_processed" };
  }

  // Vérifier activation
  const enabled = await isAutoReplyEnabled(advertiserId, message.platform);
  if (!enabled) {
    return { replied: false, error: "channel_disabled" };
  }

  try {
    const reply = await generateAIReply(advertiserId, message);
    let replied = false;
    let simulated = false;

    switch (message.platform) {
      case "messenger":
        replied = await sendMessengerReply(advertiserId, message.senderId, reply);
        if (!replied) simulated = true;
        break;
      case "instagram_dm":
        replied = await sendInstagramDMReply(advertiserId, message.senderId, reply);
        if (!replied) simulated = true;
        break;
      case "instagram_comment":
        if (message.commentId) {
          replied = await replyToInstagramComment(advertiserId, message.commentId, reply);
        }
        if (!replied) simulated = true;
        break;
      case "tiktok_comment":
        if (message.postId && message.commentId) {
          replied = await replyToTikTokComment(advertiserId, message.postId, message.commentId, reply);
        }
        if (!replied) simulated = true;
        break;
      case "whatsapp":
        replied = await sendWhatsAppReply(advertiserId, message.senderId, reply);
        if (!replied) simulated = true;
        break;
    }

    return { replied: replied || simulated, response: reply, simulated };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error("[AutoReply] Error:", errMsg);
    return { replied: false, error: errMsg };
  }
}

// ─────────────────────────────────────────────
// Parsers Webhooks
// ─────────────────────────────────────────────

export function parseMetaMessengerWebhook(body: Record<string, unknown>): IncomingPlatformMessage | null {
  try {
    const entry = (body.entry as Record<string, unknown>[])?.[0];
    const messaging = (entry?.messaging as Record<string, unknown>[])?.[0];
    if (!messaging?.message) return null;
    const msg = messaging.message as Record<string, unknown>;
    if (msg.is_echo) return null;
    return {
      platform: "messenger",
      senderId: (messaging.sender as Record<string, unknown>)?.id as string,
      recipientId: (messaging.recipient as Record<string, unknown>)?.id as string,
      messageId: msg.mid as string ?? `msg_${Date.now()}`,
      text: (msg.text as string) ?? "",
      timestamp: messaging.timestamp as number ?? Date.now(),
    };
  } catch { return null; }
}

export function parseInstagramWebhook(body: Record<string, unknown>): IncomingPlatformMessage | null {
  try {
    const entry = (body.entry as Record<string, unknown>[])?.[0];
    const changes = (entry?.changes as Record<string, unknown>[])?.[0];
    const value = changes?.value as Record<string, unknown>;

    if (changes?.field === "messages") {
      const m = (entry?.messaging as Record<string, unknown>[])?.[0];
      if (!m) return null;
      const msg = m.message as Record<string, unknown>;
      return {
        platform: "instagram_dm",
        senderId: (m.sender as Record<string, unknown>)?.id as string,
        recipientId: (m.recipient as Record<string, unknown>)?.id as string,
        messageId: msg?.mid as string ?? `ig_${Date.now()}`,
        text: (msg?.text as string) ?? "",
        timestamp: Date.now(),
      };
    }

    if (changes?.field === "comments") {
      return {
        platform: "instagram_comment",
        senderId: (value?.from as Record<string, unknown>)?.id as string ?? "unknown",
        senderName: (value?.from as Record<string, unknown>)?.name as string,
        recipientId: entry?.id as string ?? "",
        messageId: value?.id as string ?? `igc_${Date.now()}`,
        commentId: value?.id as string,
        postId: (value?.media as Record<string, unknown>)?.id as string,
        text: (value?.text as string) ?? "",
        timestamp: Date.now(),
      };
    }
    return null;
  } catch { return null; }
}

export function parseWhatsAppWebhook(body: Record<string, unknown>): IncomingPlatformMessage | null {
  try {
    const entry = (body.entry as Record<string, unknown>[])?.[0];
    const change = (entry?.changes as Record<string, unknown>[])?.[0];
    const value = change?.value as Record<string, unknown>;
    const msg = (value?.messages as Record<string, unknown>[])?.[0];
    if (!msg || msg.type !== "text") return null;
    const contact = (value?.contacts as Record<string, unknown>[])?.[0];
    return {
      platform: "whatsapp",
      senderId: msg.from as string,
      senderName: (contact?.profile as Record<string, unknown>)?.name as string,
      recipientId: (value?.metadata as Record<string, unknown>)?.display_phone_number as string ?? "",
      messageId: msg.id as string,
      text: (msg.text as Record<string, unknown>)?.body as string ?? "",
      timestamp: parseInt(msg.timestamp as string ?? "0"),
    };
  } catch { return null; }
}

export function parseTwilioWhatsAppWebhook(body: Record<string, string>): IncomingPlatformMessage | null {
  if (!body.From || !body.Body) return null;
  return {
    platform: "whatsapp",
    senderId: body.From.replace("whatsapp:", ""),
    recipientId: (body.To ?? "").replace("whatsapp:", ""),
    messageId: body.MessageSid ?? `twilio_${Date.now()}`,
    text: body.Body,
    timestamp: Math.floor(Date.now() / 1000),
    senderName: body.ProfileName,
  };
}

export function parseTikTokCommentWebhook(body: Record<string, unknown>): IncomingPlatformMessage | null {
  try {
    if (body.event !== "comment.create") return null;
    const data = body.data as Record<string, unknown>;
    return {
      platform: "tiktok_comment",
      senderId: data?.user_id as string ?? "unknown",
      senderName: data?.display_name as string,
      recipientId: data?.video_owner_id as string ?? "",
      messageId: data?.comment_id as string ?? `tiktok_${Date.now()}`,
      commentId: data?.comment_id as string,
      postId: data?.video_id as string,
      text: (data?.text as string) ?? "",
      timestamp: (data?.create_time as number) ?? Math.floor(Date.now() / 1000),
    };
  } catch { return null; }
}
