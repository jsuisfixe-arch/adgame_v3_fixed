/**
 * AdGame Pro — Social Service
 * ─────────────────────────────────────────────────────────────
 * Gère :
 *  • Publication réelle sur Facebook, Instagram, TikTok, LinkedIn
 *  • Génération de contenu via OpenAI (BYOK annonceur)
 *  • Génération d'images DALL-E 3
 *  • Prompt Engine : personnalité de marque + produits + FAQ
 *  • Worker de planification des posts
 */

import prisma from "../prisma";
import { getDecryptedKey } from "./byokManager";

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

export type SocialNetwork = "facebook" | "instagram" | "tiktok" | "linkedin" | "whatsapp";

export interface PublishResult {
  success: boolean;
  postId?: string;
  postUrl?: string;
  error?: string;
  simulated?: boolean;
}

export interface PostContent {
  text: string;
  imageUrl?: string;
  hashtags?: string[];
  videoUrl?: string;
}

// ─────────────────────────────────────────────
// OpenAI Client (BYOK annonceur)
// ─────────────────────────────────────────────

async function getOpenAI(advertiserId: number) {
  // SECURITY FIX: Utilise getDecryptedKey() pour déchiffrer la clé AES-256
  // avant usage. Sans ça, la clé chiffrée était envoyée telle quelle à OpenAI.
  const apiKey =
    (await getDecryptedKey(advertiserId, "openai")) ??
    process.env.OPENAI_API_KEY;
  if (!apiKey?.startsWith("sk-")) return null;

  // Utiliser l'API OpenAI via fetch natif (pas besoin du package openai)
  return { apiKey };
}

async function callOpenAI(
  apiKey: string,
  messages: Array<{ role: string; content: string }>,
  options: { model?: string; max_tokens?: number; temperature?: number; json?: boolean } = {}
): Promise<string> {
  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: options.model ?? "gpt-4o-mini",
      messages,
      max_tokens: options.max_tokens ?? 500,
      temperature: options.temperature ?? 0.7,
      ...(options.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!resp.ok) throw new Error(`OpenAI error: ${resp.status} ${await resp.text()}`);
  const data = await resp.json() as { choices: Array<{ message: { content: string } }> };
  return data.choices[0]?.message?.content ?? "";
}

// ─────────────────────────────────────────────
// Prompt Engine — personnalité de marque
// ─────────────────────────────────────────────

const promptCache = new Map<number, { prompt: string; at: number }>();

export async function buildBrandPrompt(
  advertiserId: number,
  network: SocialNetwork
): Promise<string> {
  const cached = promptCache.get(advertiserId);
  if (cached && Date.now() - cached.at < 3_600_000) return cached.prompt;

  const config = await prisma.autoReplyConfig.findUnique({ where: { advertiserId } });
  const profile = await prisma.advertiserProfile.findUnique({ where: { id: advertiserId } });

  const brandName = config?.brandName || profile?.businessName || "Notre entreprise";
  const sector = profile?.businessType || "commerce";

  const toneMap: Record<string, string> = {
    formal: "professionnel et formel",
    friendly: "chaleureux et accessible",
    dynamic: "dynamique et enthousiaste",
    luxury: "élégant et haut de gamme",
  };

  const channelRules: Record<SocialNetwork, string> = {
    facebook: "Posts Facebook: 1-3 paragraphes, call-to-action, hashtags pertinents.",
    instagram: "Posts Instagram: visuels, émojis, 5-10 hashtags tendance, ton inspirant.",
    tiktok: "Posts TikTok: hook accrocheur, ton jeune, hashtags #fyp, idée de vidéo courte.",
    linkedin: "Posts LinkedIn: professionnel, thought leadership, insight business, sobre.",
    whatsapp: "Messages WhatsApp: concis, 2-3 phrases max, chaleureux, pratique.",
  };

  const faqItems = Array.isArray(config?.faqJson) ? config.faqJson as Array<{ question: string; answer: string }> : [];
  const faqSection = faqItems.length > 0
    ? `\nFAQ:\n${faqItems.map((f) => `Q: ${f.question}\nR: ${f.answer}`).join("\n")}`
    : "";

  const contactSection = [
    config?.phoneNumber && `📞 ${config.phoneNumber}`,
    config?.email && `📧 ${config.email}`,
    config?.address && `📍 ${config.address}`,
    config?.businessHours && `🕐 ${config.businessHours}`,
  ].filter(Boolean).join("\n");

  const prompt = `Tu es ${config?.aiRole || "l'assistant IA"} de **${brandName}** (${sector}).
Ton: ${toneMap[config?.tone ?? "friendly"] ?? "chaleureux"}.
${config?.aiMission ? `Mission: ${config.aiMission}` : ""}
${channelRules[network]}
${config?.scrapedContent ? `\nContenu de notre site:\n${config.scrapedContent.slice(0, 2000)}` : ""}
${config?.customPricing ? `\nTarifs: ${config.customPricing}` : ""}
${faqSection}
${contactSection ? `\nCoordonnées:\n${contactSection}` : ""}
${config?.customInstructions ? `\nInstructions spéciales: ${config.customInstructions}` : ""}

RÈGLES:
- Représente fidèlement ${brandName}
- Ne jamais faire de promesses contractuelles sans validation
- Si la question dépasse tes attributions: "${config?.escalationMessage || "Je transmets à notre équipe."}"
- Langue: ${config?.language === "auto" ? "détecte et réponds dans la langue du client" : config?.language || "français"}`;

  promptCache.set(advertiserId, { prompt, at: Date.now() });
  return prompt;
}

export function clearPromptCache(advertiserId: number) {
  promptCache.delete(advertiserId);
}

// ─────────────────────────────────────────────
// Génération de contenu IA
// ─────────────────────────────────────────────

export async function generatePostContent(
  advertiserId: number,
  subject: string,
  tone: string,
  network: SocialNetwork
): Promise<{ content: string; hashtags: string[]; usedAI: boolean }> {
  const openai = await getOpenAI(advertiserId);

  if (openai) {
    try {
      const brandPrompt = await buildBrandPrompt(advertiserId, network);
      const networkConstraints: Record<SocialNetwork, string> = {
        facebook: "Post Facebook engageant, 150-300 mots avec call-to-action.",
        instagram: "Caption Instagram percutante, <150 mots. Génère aussi 8 hashtags dans 'hashtags'.",
        tiktok: "Script TikTok accrocheur <100 mots. Hook dans les 3 premières secondes. Génère 5 hashtags.",
        linkedin: "Post LinkedIn professionnel, 200-400 mots, ton expert.",
        whatsapp: "Message WhatsApp court et direct, 50-100 mots max.",
      };

      const result = await callOpenAI(
        openai.apiKey,
        [
          { role: "system", content: brandPrompt },
          {
            role: "user",
            content: `Crée un post ${network} sur le sujet: "${subject}". Ton: ${tone}. ${networkConstraints[network]}\n\nRéponds en JSON: {"content": "...", "hashtags": ["tag1", "tag2"]}`,
          },
        ],
        { json: true, max_tokens: 600, temperature: 0.8 }
      );

      const parsed = JSON.parse(result) as { content?: string; hashtags?: string[] };
      return {
        content: parsed.content ?? result,
        hashtags: parsed.hashtags ?? [],
        usedAI: true,
      };
    } catch (err) {
      console.error("[SocialService] OpenAI generation failed:", err);
    }
  }

  // Fallback templates
  const emoji: Record<string, string> = { promotional: "🔥", informative: "ℹ️", entertaining: "😄", urgent: "⚡" };
  const hashtags: Record<SocialNetwork, string[]> = {
    facebook: ["#AdGame", "#Promo", "#Tunisie"],
    instagram: ["#Tunisie", "#Deal", "#Promo", "#Style"],
    tiktok: ["#fyp", "#tunisie", "#deal", "#trending"],
    linkedin: ["#Business", "#Opportunité"],
    whatsapp: [],
  };

  return {
    content: `${emoji[tone] ?? "✨"} ${subject}\n\nDécouvrez notre offre exclusive ! Profitez de nos promotions et réductions spéciales.\n💌 Contactez-nous dès maintenant.`,
    hashtags: hashtags[network] ?? [],
    usedAI: false,
  };
}

// ─────────────────────────────────────────────
// Génération d'image DALL-E 3
// ─────────────────────────────────────────────

export async function generatePostImage(
  advertiserId: number,
  prompt: string,
  network: SocialNetwork
): Promise<string | null> {
  const openai = await getOpenAI(advertiserId);
  if (!openai) return null;

  const sizeMap: Record<SocialNetwork, string> = {
    instagram: "1024x1024",
    facebook: "1792x1024",
    tiktok: "1024x1792",
    linkedin: "1792x1024",
    whatsapp: "1024x1024",
  };

  try {
    const resp = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${openai.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "dall-e-3",
        prompt: `${prompt}. Style: professional social media image for ${network}, high quality, no text overlay.`,
        n: 1,
        size: sizeMap[network] ?? "1024x1024",
        response_format: "url",
      }),
    });
    if (!resp.ok) return null;
    const data = await resp.json() as { data: Array<{ url: string }> };
    return data.data?.[0]?.url ?? null;
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────
// Scraping de site web (pour le prompt engine)
// ─────────────────────────────────────────────

export async function scrapeWebsite(url: string, advertiserId: number): Promise<string> {
  try {
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": "AdGame-Bot/1.0" },
    });
    const html = await res.text();
    const text = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim()
      .slice(0, 3000);

    // Résumer avec IA si disponible
    const openai = await getOpenAI(advertiserId);
    if (openai && text.length > 200) {
      const summary = await callOpenAI(
        openai.apiKey,
        [
          { role: "system", content: "Résume ce contenu web en bullet points: produits, services, tarifs, valeurs, contact. Max 400 mots." },
          { role: "user", content: text },
        ],
        { max_tokens: 500, temperature: 0.3 }
      );
      return summary;
    }
    return text;
  } catch {
    return "";
  }
}

// ─────────────────────────────────────────────
// Publication sur les plateformes
// ─────────────────────────────────────────────

async function getToken(advertiserId: number, network: SocialNetwork): Promise<string | null> {
  const profile = await prisma.advertiserProfile.findUnique({
    where: { id: advertiserId },
    select: { instagram: true, tiktok: true, website: true },
  });
  const config = await prisma.autoReplyConfig.findUnique({ where: { advertiserId } });

  switch (network) {
    case "facebook":
    case "instagram":
      return profile?.instagram || process.env.FACEBOOK_ACCESS_TOKEN || null;
    case "tiktok":
      return profile?.tiktok || process.env.TIKTOK_ACCESS_TOKEN || null;
    case "linkedin":
      return profile?.website || process.env.LINKEDIN_ACCESS_TOKEN || null;
    case "whatsapp":
      return config?.wabaAccessToken || process.env.WABA_ACCESS_TOKEN || null;
    default:
      return null;
  }
}

export async function publishPost(
  advertiserId: number,
  postId: number,
  content: PostContent,
  network: SocialNetwork
): Promise<PublishResult> {
  const token = await getToken(advertiserId, network);

  if (!token) {
    // Mode simulation — pas de token configuré
    console.log(`[SocialService] Simulating ${network} publish for advertiser ${advertiserId}`);
    await prisma.socialPost.update({
      where: { id: postId },
      data: {
        status: "published",
        publishedAt: new Date(),
        platformPostId: `sim_${network}_${Date.now()}`,
        platformUrl: `https://www.${network}.com/p/sim_${Date.now()}`,
      },
    });
    return { success: true, simulated: true, postId: `sim_${Date.now()}` };
  }

  try {
    let result: PublishResult = { success: false };

    if (network === "facebook") result = await publishToFacebook(token, content);
    else if (network === "instagram") result = await publishToInstagram(token, content);
    else if (network === "tiktok") result = await publishToTikTok(token, content);
    else if (network === "linkedin") result = await publishToLinkedIn(token, content);

    await prisma.socialPost.update({
      where: { id: postId },
      data: {
        status: result.success ? "published" : "failed",
        publishedAt: result.success ? new Date() : null,
        platformPostId: result.postId ?? null,
        platformUrl: result.postUrl ?? null,
        error: result.success ? null : result.error,
      },
    });

    return result;
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    await prisma.socialPost.update({
      where: { id: postId },
      data: { status: "failed", error: errMsg },
    });
    return { success: false, error: errMsg };
  }
}

async function publishToFacebook(token: string, content: PostContent): Promise<PublishResult> {
  const body: Record<string, string> = { message: buildFullText(content), access_token: token };
  if (content.imageUrl) body.url = content.imageUrl;

  const endpoint = content.imageUrl
    ? `https://graph.facebook.com/v18.0/me/photos`
    : `https://graph.facebook.com/v18.0/me/feed`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json() as Record<string, unknown>;
  if (data["error"]) return { success: false, error: JSON.stringify(data["error"]) };
  const id = data["id"] as string;
  return { success: true, postId: id, postUrl: `https://www.facebook.com/${id}` };
}

async function publishToInstagram(token: string, content: PostContent): Promise<PublishResult> {
  // Step 1: Create container
  const containerRes = await fetch(`https://graph.facebook.com/v18.0/me/media`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      image_url: content.imageUrl ?? "https://via.placeholder.com/1080x1080",
      caption: buildFullText(content),
      access_token: token,
    }),
  });
  const containerData = await containerRes.json() as Record<string, unknown>;
  if (!containerData["id"]) return { success: false, error: JSON.stringify(containerData) };

  // Step 2: Publish
  const publishRes = await fetch(`https://graph.facebook.com/v18.0/me/media_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ creation_id: containerData["id"], access_token: token }),
  });
  const publishData = await publishRes.json() as Record<string, unknown>;
  const mediaId = publishData["id"] as string;
  if (!mediaId) return { success: false, error: JSON.stringify(publishData) };
  return { success: true, postId: mediaId, postUrl: `https://www.instagram.com/p/${mediaId}` };
}

async function publishToTikTok(token: string, content: PostContent): Promise<PublishResult> {
  const res = await fetch(`https://open.tiktokapis.com/v2/post/publish/video/init/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      post_info: {
        title: content.text.slice(0, 100),
        privacy_level: "PUBLIC_TO_EVERYONE",
        disable_duet: false,
        disable_comment: false,
      },
      source_info: { source: "PULL_FROM_URL", video_url: content.videoUrl ?? "" },
    }),
  });
  const data = await res.json() as Record<string, unknown>;
  const publishId = (data["data"] as Record<string, unknown>)?.["publish_id"] as string;
  if (!publishId) return { success: false, error: JSON.stringify(data) };
  return { success: true, postId: publishId };
}

async function publishToLinkedIn(token: string, content: PostContent): Promise<PublishResult> {
  const res = await fetch(`https://api.linkedin.com/v2/ugcPosts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify({
      author: "urn:li:person:me",
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: buildFullText(content) },
          shareMediaCategory: "NONE",
        },
      },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
    }),
  });
  const data = await res.json() as Record<string, unknown>;
  const postId = data["id"] as string;
  if (!postId) return { success: false, error: JSON.stringify(data) };
  return { success: true, postId, postUrl: `https://www.linkedin.com/feed/update/${postId}` };
}

function buildFullText(content: PostContent): string {
  const tags = content.hashtags?.map((h) => `#${h.replace(/^#/, "")}`).join(" ") ?? "";
  return tags ? `${content.text}\n\n${tags}` : content.text;
}

// ─────────────────────────────────────────────
// Worker de planification (cron 60s)
// ─────────────────────────────────────────────

let workerInterval: NodeJS.Timeout | null = null;

export async function processScheduledPosts() {
  const due = await prisma.socialPost.findMany({
    where: { status: "scheduled", scheduledAt: { lte: new Date() } },
    include: { advertiser: { select: { id: true } } },
    take: 20,
  });

  for (const post of due) {
    await publishPost(post.advertiser.id, post.id, {
      text: post.content,
      imageUrl: post.imageUrl ?? undefined,
      hashtags: post.hashtags,
    }, post.network as SocialNetwork);
  }
}

export function startSocialWorker() {
  if (workerInterval) return;
  console.log("[SocialWorker] Starting — checks every 60s");
  processScheduledPosts().catch(console.error);
  workerInterval = setInterval(() => processScheduledPosts().catch(console.error), 60_000);
}

export function stopSocialWorker() {
  if (workerInterval) { clearInterval(workerInterval); workerInterval = null; }
}
