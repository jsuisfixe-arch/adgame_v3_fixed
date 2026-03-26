/**
 * AdGame Pro — Social Router (tRPC)
 * Remplace socialAddonRouter avec système complet :
 * BYOK · Génération IA · Publication réelle · Analytics · Auto-Reply
 */

import { router, advertiserProcedure, protectedProcedure } from "../trpc";
import { z } from "zod";
import prisma from "../prisma";
import {
  getBYOKStatus,
  saveBYOKKeys,
  validateAllKeys,
  getDecryptedKey,
} from "../services/byokManager";
import {
  generatePostContent,
  generatePostImage,
  scrapeWebsite,
  publishPost,
  buildBrandPrompt,
  clearPromptCache,
} from "../services/socialService";
import { clearAutoReplyCache } from "../services/autoReplyService";

const NETWORKS = ["facebook", "instagram", "tiktok", "linkedin", "whatsapp"] as const;
type Network = typeof NETWORKS[number];

// ─────────────────────────────────────────────
// BYOK — Gestion des clés API
// ─────────────────────────────────────────────

export const socialRouter = router({

  // Statut addon (backward compat)
  getStatus: protectedProcedure.query(async ({ ctx }) => {
    const profile = await prisma.advertiserProfile.findUnique({
      where: { userId: ctx.user.id },
      select: { openaiKey: true, facebook: true },
    });
    const config = await prisma.autoReplyConfig.findFirst({
      where: { advertiser: { userId: ctx.user.id } },
    });
    return {
      isActive: !!(profile?.facebook === "active" || profile?.openaiKey),
      hasOpenAiKey: !!profile?.openaiKey,
      price: 50,
      activeUntil: null,
      openaiKeyValid: config?.openaiKeyValid ?? false,
      facebookKeyValid: config?.facebookKeyValid ?? false,
      whatsappKeyValid: config?.whatsappKeyValid ?? false,
      tiktokKeyValid: config?.tiktokKeyValid ?? false,
    };
  }),

  activate: advertiserProcedure.mutation(async ({ ctx }) => {
    await prisma.advertiserProfile.update({
      where: { userId: ctx.user.id },
      data: { facebook: "active" },
    });
    return { success: true };
  }),

  deactivate: advertiserProcedure.mutation(async ({ ctx }) => {
    await prisma.advertiserProfile.update({
      where: { userId: ctx.user.id },
      data: { facebook: null },
    });
    return { success: true };
  }),

  // ── BYOK Keys ──────────────────────────────────────────────

  /**
   * Récupère le statut de toutes les clés (masquées, validité, placeholders)
   */
  getBYOKStatus: advertiserProcedure.query(async ({ ctx }) => {
    const profile = await prisma.advertiserProfile.findUnique({
      where: { userId: ctx.user.id },
      select: { id: true },
    });
    if (!profile) throw new Error("Profil annonceur non trouvé");
    return getBYOKStatus(profile.id);
  }),

  /**
   * Sauvegarde les clés API (chiffrées AES-256)
   */
  saveBYOKKeys: advertiserProcedure
    .input(z.object({
      openaiKey: z.string().optional(),
      wabaPhoneNumberId: z.string().optional(),
      wabaAccessToken: z.string().optional(),
      whatsappVerifyToken: z.string().optional(),
      facebookPageToken: z.string().optional(),
      facebookPageId: z.string().optional(),
      instagramAccountId: z.string().optional(),
      tiktokAccessToken: z.string().optional(),
      tiktokOpenId: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil annonceur non trouvé");

      await saveBYOKKeys(profile.id, input);

      // Invalider les caches prompt
      clearPromptCache(profile.id);
      clearAutoReplyCache(profile.id);

      return { success: true };
    }),

  /**
   * Supprime une clé spécifique
   */
  deleteBYOKKey: advertiserProcedure
    .input(z.object({
      key: z.enum(["openaiKey", "wabaAccessToken", "facebookPageToken", "tiktokAccessToken"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil non trouvé");

      if (input.key === "openaiKey") {
        await prisma.advertiserProfile.update({
          where: { id: profile.id },
          data: { openaiKey: null },
        });
      } else {
        const configField: Record<string, unknown> = { [input.key]: null };
        if (input.key === "facebookPageToken") {
          configField.facebookKeyValid = false;
        } else if (input.key === "wabaAccessToken") {
          configField.whatsappKeyValid = false;
        } else if (input.key === "tiktokAccessToken") {
          configField.tiktokKeyValid = false;
        }
        await prisma.autoReplyConfig.updateMany({
          where: { advertiser: { userId: ctx.user.id } },
          data: configField,
        });
      }

      clearPromptCache(profile.id);
      return { success: true };
    }),

  /**
   * Teste toutes les clés contre leurs APIs respectives
   */
  validateKeys: advertiserProcedure.mutation(async ({ ctx }) => {
    const profile = await prisma.advertiserProfile.findUnique({
      where: { userId: ctx.user.id },
      select: { id: true },
    });
    if (!profile) throw new Error("Profil non trouvé");
    const status = await validateAllKeys(profile.id);
    return status;
  }),

  // ── Prompt Engine / Config de marque ─────────────────────────

  /**
   * Récupère la configuration complète du prompt engine
   */
  getBrandConfig: advertiserProcedure.query(async ({ ctx }) => {
    const profile = await prisma.advertiserProfile.findUnique({
      where: { userId: ctx.user.id },
      select: { id: true, businessName: true, businessType: true, phone: true, website: true, description: true },
    });
    if (!profile) return null;

    const config = await prisma.autoReplyConfig.findUnique({
      where: { advertiserId: profile.id },
    });

    return {
      // Identité
      brandName: config?.brandName || profile.businessName,
      aiRole: config?.aiRole || "assistant virtuel",
      aiMission: config?.aiMission || "",
      tone: config?.tone || "friendly",
      language: config?.language || "auto",
      // Contact
      phoneNumber: config?.phoneNumber || profile.phone || "",
      email: config?.email || "",
      address: config?.address || "",
      businessHours: config?.businessHours || "",
      escalationMessage: config?.escalationMessage || "",
      // Contenu
      websiteUrl: config?.websiteUrl || profile.website || "",
      scrapedContent: config?.scrapedContent || profile.description || "",
      customPricing: config?.customPricing || "",
      faqItems: Array.isArray(config?.faqJson) ? config.faqJson : [],
      customInstructions: config?.customInstructions || "",
      // Canaux activés
      whatsappEnabled: config?.whatsappEnabled || false,
      messengerEnabled: config?.messengerEnabled || false,
      instagramDmEnabled: config?.instagramDmEnabled || false,
      instagramCmtEnabled: config?.instagramCmtEnabled || false,
      tiktokCmtEnabled: config?.tiktokCmtEnabled || false,
    };
  }),

  /**
   * Sauvegarde la configuration du prompt engine + canaux
   */
  saveBrandConfig: advertiserProcedure
    .input(z.object({
      brandName: z.string().optional(),
      aiRole: z.string().optional(),
      aiMission: z.string().max(2000).optional(),
      tone: z.enum(["formal", "friendly", "dynamic", "luxury"]).optional(),
      language: z.enum(["auto", "fr", "ar", "dar", "tun", "alg", "en"]).optional(),
      phoneNumber: z.string().optional(),
      email: z.string().optional(),
      address: z.string().optional(),
      businessHours: z.string().optional(),
      escalationMessage: z.string().optional(),
      websiteUrl: z.string().optional(),
      scrapedContent: z.string().max(5000).optional(),
      customPricing: z.string().max(2000).optional(),
      faqItems: z.array(z.object({ question: z.string(), answer: z.string() })).max(20).optional(),
      customInstructions: z.string().max(3000).optional(),
      // Canaux
      whatsappEnabled: z.boolean().optional(),
      messengerEnabled: z.boolean().optional(),
      instagramDmEnabled: z.boolean().optional(),
      instagramCmtEnabled: z.boolean().optional(),
      tiktokCmtEnabled: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil non trouvé");

      const { faqItems, ...rest } = input;
      await prisma.autoReplyConfig.upsert({
        where: { advertiserId: profile.id },
        update: {
          ...rest,
          ...(faqItems !== undefined ? { faqJson: faqItems } : {}),
        },
        create: {
          advertiserId: profile.id,
          ...rest,
          ...(faqItems !== undefined ? { faqJson: faqItems } : {}),
        },
      });

      clearPromptCache(profile.id);
      clearAutoReplyCache(profile.id);
      return { success: true };
    }),

  /**
   * Scrape et résume le contenu d'une URL
   */
  scrapeWebsite: advertiserProcedure
    .input(z.object({ url: z.string().url() }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil non trouvé");
      const content = await scrapeWebsite(input.url, profile.id);
      return { success: true, content };
    }),

  /**
   * Prévisualise le prompt et une réponse test
   */
  previewPrompt: advertiserProcedure
    .input(z.object({
      channel: z.enum(["facebook", "instagram", "tiktok", "linkedin", "whatsapp"]).default("whatsapp"),
      testMessage: z.string().default("Bonjour, quels sont vos tarifs ?"),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true, businessName: true },
      });
      if (!profile) throw new Error("Profil non trouvé");

      const prompt = await buildBrandPrompt(profile.id, input.channel as Network);
      const apiKey = await getDecryptedKey(profile.id, "openai");

      if (apiKey?.startsWith("sk-")) {
        try {
          const res = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              model: "gpt-4o-mini",
              messages: [
                { role: "system", content: prompt },
                { role: "user", content: input.testMessage },
              ],
              max_tokens: 300,
              temperature: 0.7,
            }),
          });
          if (res.ok) {
            const data = await res.json() as { choices: Array<{ message: { content: string } }> };
            const reply = data.choices[0]?.message?.content?.trim();
            return { prompt, sampleReply: reply ?? "(Pas de réponse)" };
          }
        } catch { /* continue */ }
      }

      return { prompt, sampleReply: "(Clé OpenAI requise pour la prévisualisation)" };
    }),

  // ── Génération de contenu ─────────────────────────────────────

  /**
   * Génère du contenu IA pour un réseau social (avec vraie API OpenAI BYOK)
   */
  generateContent: advertiserProcedure
    .input(z.object({
      subject: z.string().min(3),
      tone: z.enum(["promotional", "informative", "entertaining", "urgent"]),
      network: z.enum(NETWORKS),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil non trouvé");

      const result = await generatePostContent(profile.id, input.subject, input.tone, input.network);
      return result;
    }),

  /**
   * Génère une image DALL-E 3 pour un post
   */
  generateImage: advertiserProcedure
    .input(z.object({
      prompt: z.string().min(10),
      network: z.enum(NETWORKS),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil non trouvé");

      const imageUrl = await generatePostImage(profile.id, input.prompt, input.network);
      if (!imageUrl) throw new Error("Génération d'image échouée. Vérifiez votre clé OpenAI.");
      return { imageUrl };
    }),

  // ── Posts ─────────────────────────────────────────────────────

  listPosts: advertiserProcedure
    .input(z.object({
      network: z.enum(NETWORKS).optional(),
      status: z.enum(["draft", "scheduled", "published", "failed"]).optional(),
      page: z.number().default(1),
      limit: z.number().default(20),
    }))
    .query(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) return { posts: [], total: 0 };

      const where = {
        advertiserId: profile.id,
        ...(input.network ? { network: input.network } : {}),
        ...(input.status ? { status: input.status as "draft" | "scheduled" | "published" | "failed" } : {}),
      };

      const [posts, total] = await Promise.all([
        prisma.socialPost.findMany({
          where,
          orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
          take: input.limit,
          skip: (input.page - 1) * input.limit,
        }),
        prisma.socialPost.count({ where }),
      ]);

      return { posts, total };
    }),

  createPost: advertiserProcedure
    .input(z.object({
      network: z.enum(NETWORKS),
      content: z.string().min(1),
      imageUrl: z.string().optional(),
      hashtags: z.array(z.string()).default([]),
      scheduledAt: z.string().datetime().optional(),
      originalPrompt: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil non trouvé");

      const post = await prisma.socialPost.create({
        data: {
          advertiserId: profile.id,
          network: input.network,
          content: input.content,
          imageUrl: input.imageUrl,
          hashtags: input.hashtags,
          originalPrompt: input.originalPrompt,
          status: input.scheduledAt ? "scheduled" : "draft",
          scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        },
      });
      return post;
    }),

  deletePost: advertiserProcedure
    .input(z.object({ postId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      const post = await prisma.socialPost.findFirst({
        where: { id: input.postId, advertiserId: profile?.id },
      });
      if (!post) throw new Error("Post non trouvé");
      if (post.status === "published") throw new Error("Impossible de supprimer un post publié");
      await prisma.socialPost.delete({ where: { id: input.postId } });
      return { success: true };
    }),

  publishPost: advertiserProcedure
    .input(z.object({ postId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil non trouvé");

      const post = await prisma.socialPost.findFirst({
        where: { id: input.postId, advertiserId: profile.id },
      });
      if (!post) throw new Error("Post non trouvé");

      const result = await publishPost(profile.id, post.id, {
        text: post.content,
        imageUrl: post.imageUrl ?? undefined,
        hashtags: post.hashtags,
      }, post.network as Network);

      return result;
    }),

  schedulePost: advertiserProcedure
    .input(z.object({
      content: z.string().min(1),
      network: z.enum(NETWORKS),
      scheduledAt: z.string().datetime().optional(),
      imageUrl: z.string().optional(),
      hashtags: z.array(z.string()).default([]),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil non trouvé");

      const scheduledDate = input.scheduledAt ? new Date(input.scheduledAt) : null;
      if (scheduledDate && scheduledDate <= new Date()) {
        throw new Error("La date de planification doit être dans le futur");
      }

      const post = await prisma.socialPost.create({
        data: {
          advertiserId: profile.id,
          network: input.network,
          content: input.content,
          imageUrl: input.imageUrl,
          hashtags: input.hashtags,
          status: scheduledDate ? "scheduled" : "draft",
          scheduledAt: scheduledDate,
        },
      });

      return { success: true, post };
    }),

  // ── Analytics ─────────────────────────────────────────────────

  getAnalytics: advertiserProcedure
    .input(z.object({ period: z.enum(["7d", "30d", "90d"]).default("30d") }).optional())
    .query(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) return null;

      const days = input?.period === "7d" ? 7 : input?.period === "90d" ? 90 : 30;
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const [published, scheduled, failed] = await Promise.all([
        prisma.socialPost.count({ where: { advertiserId: profile.id, status: "published", createdAt: { gte: since } } }),
        prisma.socialPost.count({ where: { advertiserId: profile.id, status: "scheduled" } }),
        prisma.socialPost.count({ where: { advertiserId: profile.id, status: "failed", createdAt: { gte: since } } }),
      ]);

      const byNetwork = await prisma.socialPost.groupBy({
        by: ["network"],
        where: { advertiserId: profile.id, createdAt: { gte: since } },
        _count: { network: true },
      });

      const totals = await prisma.socialPost.aggregate({
        where: { advertiserId: profile.id, status: "published", createdAt: { gte: since } },
        _sum: { likesCount: true, commentsCount: true, sharesCount: true, reachCount: true },
      });

      return {
        period: input?.period ?? "30d",
        postsPublished: published,
        postsScheduled: scheduled,
        postsFailed: failed,
        totalLikes: totals._sum.likesCount ?? 0,
        totalComments: totals._sum.commentsCount ?? 0,
        totalShares: totals._sum.sharesCount ?? 0,
        totalReach: totals._sum.reachCount ?? 0,
        byNetwork: byNetwork.map((r) => ({ network: r.network, total: r._count.network })),
      };
    }),

  // Backward compat
  getKeys: protectedProcedure.query(async ({ ctx }) => {
    const profile = await prisma.advertiserProfile.findUnique({
      where: { userId: ctx.user.id },
      select: { id: true, openaiKey: true, instagram: true, tiktok: true, website: true },
    });
    return {
      openAiKey: profile?.openaiKey ? "sk-***" : "",
      facebookToken: "",
      instagramToken: profile?.instagram ? "***" : "",
      tiktokToken: profile?.tiktok ? "***" : "",
      linkedinToken: profile?.website ? "***" : "",
    };
  }),
});

// Export backward-compat alias
export const socialAddonRouter = socialRouter;
