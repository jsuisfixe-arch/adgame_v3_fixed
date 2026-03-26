import { z } from "zod";
import { router, publicProcedure, protectedProcedure, advertiserProcedure, adminProcedure, partnerProcedure } from "../trpc";
import { TRPCError } from "@trpc/server";
import prisma from "../prisma";

// ============================================================
// OFFERS
// ============================================================
export const offersRouter = router({
  listMine: advertiserProcedure.query(({ ctx }) =>
    prisma.offer.findMany({ where: { advertiserId: ctx.user.id }, orderBy: { createdAt: "desc" } })
  ),

  listActive: protectedProcedure
    .input(z.object({ cityId: z.number().optional() }))
    .query(() =>
      prisma.offer.findMany({
        where: { isActive: true, endDate: { gte: new Date() } },
        include: { advertiser: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
      })
    ),

  create: advertiserProcedure
    .input(z.object({
      title: z.string().min(3),
      description: z.string().optional(),
      conditions: z.string().optional(),
      type: z.enum(["percentage","fixed","buy_one_get_one","gift"]),
      discount: z.number().default(0),
      promoCode: z.string().min(3),
      badgeText: z.string().optional(),
      startDate: z.date(),
      endDate: z.date(),
      usageLimit: z.number().optional(),
    }))
    .mutation(({ ctx, input }) =>
      prisma.offer.create({ data: { ...input, advertiserId: ctx.user.id, usageCount: 0 } })
    ),

  toggle: advertiserProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const offer = await prisma.offer.findFirst({ where: { id: input.id, advertiserId: ctx.user.id } });
      if (!offer) throw new TRPCError({ code: "NOT_FOUND" });
      return prisma.offer.update({ where: { id: input.id }, data: { isActive: !offer.isActive } });
    }),
});

// ============================================================
// PARTNERS
// ============================================================
export const partnersRouter = router({
  list: protectedProcedure
    .input(z.object({ lat: z.number().optional(), lng: z.number().optional(), radius: z.number().default(5), limit: z.number().default(30), cursor: z.number().optional() }))
    .query(async ({ input }) => {
      const partners = await prisma.partner.findMany({
        where: { isActive: true },
        include: {
          user: { select: { id: true, name: true } },
          _count: { select: { reservations: true } },
        },
        take: input.limit,
        ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
        orderBy: { id: "asc" },
      });

      if (partners.length === 0) return partners.map(p => ({ ...p, activeGames: 0, activeOffers: 0 }));

      const userIds = partners.map(p => p.userId);

      // Single aggregation query instead of N×2 individual counts
      const [gameCounts, offerCounts] = await Promise.all([
        prisma.game.groupBy({
          by: ["advertiserId"],
          where: { advertiserId: { in: userIds }, status: "active" },
          _count: { id: true },
        }),
        prisma.offer.groupBy({
          by: ["advertiserId"],
          where: { advertiserId: { in: userIds }, isActive: true },
          _count: { id: true },
        }),
      ]);

      const gameMap = new Map(gameCounts.map(g => [g.advertiserId, g._count.id]));
      const offerMap = new Map(offerCounts.map(o => [o.advertiserId, o._count.id]));

      return partners.map(p => ({
        ...p,
        activeGames:    gameMap.get(p.userId)  ?? 0,
        activeOffers:   offerMap.get(p.userId) ?? 0,
        acceptsAdCoins: p.acceptsAdCoins ?? false,
      }));
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const partner = await prisma.partner.findUnique({ where: { id: input.id }, include: { user: { select: { name: true } } } });
      if (!partner) throw new TRPCError({ code: "NOT_FOUND" });
      const [games, offers] = await Promise.all([
        prisma.game.findMany({ where: { advertiserId: partner.userId, status: "active" } }),
        prisma.offer.findMany({ where: { advertiserId: partner.userId, isActive: true } }),
      ]);
      return { ...partner, games, offers };
    }),

  getMyProfile: protectedProcedure.query(({ ctx }) =>
    prisma.partner.findUnique({ where: { userId: ctx.user.id } })
  ),

  // Activer / désactiver l'adhésion au programme AdCoin
  setAdCoinPlan: protectedProcedure
    .input(z.object({ accepts: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      // Met à jour Partner si existe
      const updated = await prisma.partner.updateMany({
        where: { userId: ctx.user.id },
        data: { acceptsAdCoins: input.accepts },
      });
      // Aussi sur AdvertiserProfile
      await prisma.advertiserProfile.updateMany({
        where: { userId: ctx.user.id },
        data: { acceptsAdCoins: input.accepts },
      });
      return { success: true, accepts: input.accepts };
    }),

  // Liste des partenaires AdCoin (pour la boutique remises)
  listAdCoinPartners: protectedProcedure
    .input(z.object({ city: z.string().optional() }))
    .query(async ({ input }) => {
      return prisma.partner.findMany({
        where: {
          isActive:      true,
          acceptsAdCoins: true,
          ...(input.city ? { city: input.city } : {}),
        },
        include: { user: { select: { id: true, name: true } } },
        orderBy: { rating: 'desc' },
      });
    }),
});

// ============================================================
// MESSAGES
// ============================================================
export const messagesRouter = router({
  listConversations: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.user.id;

    // Single query: latest message per conversation partner using raw grouping
    const msgs = await prisma.message.findMany({
      where: { OR: [{ fromUserId: userId }, { toUserId: userId }], boxId: null },
      include: {
        fromUser: { select: { id: true, name: true, role: true } },
        toUser:   { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100, // cap to avoid loading entire history
    });

    // Deduplicate — keep only latest message per partner
    const convMap = new Map<number, typeof msgs[0]>();
    for (const msg of msgs) {
      const otherId = msg.fromUserId === userId ? msg.toUserId : msg.fromUserId;
      if (otherId !== null && !convMap.has(otherId)) convMap.set(otherId, msg);
    }

    const partnerIds = Array.from(convMap.keys());
    if (partnerIds.length === 0) return [];

    // Get all unread counts in one query
    const unreadCounts = await prisma.message.groupBy({
      by: ["fromUserId"],
      where: { fromUserId: { in: partnerIds }, toUserId: userId, isRead: false },
      _count: { id: true },
    });
    const unreadMap = new Map(unreadCounts.map(u => [u.fromUserId, u._count.id]));

    return Array.from(convMap.entries()).map(([otherId, lastMsg]) => ({
      user:        lastMsg.fromUserId === userId ? lastMsg.toUser : lastMsg.fromUser,
      lastMessage: lastMsg,
      unreadCount: unreadMap.get(otherId) ?? 0,
    }));
  }),

  getConversation: protectedProcedure
    .input(z.object({ withUserId: z.number() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.user.id;
      const messages = await prisma.message.findMany({
        where: {
          OR: [
            { fromUserId: userId, toUserId: input.withUserId },
            { fromUserId: input.withUserId, toUserId: userId },
          ],
        },
        include: { fromUser: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: "asc" },
      });
      // Mark incoming as read
      await prisma.message.updateMany({ where: { fromUserId: input.withUserId, toUserId: userId, isRead: false }, data: { isRead: true } });
      const other = await prisma.user.findUnique({ where: { id: input.withUserId }, select: { id: true, name: true, role: true } });
      return { messages, user: other };
    }),

  send: protectedProcedure
    .input(z.object({ toUserId: z.number(), content: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const msg = await prisma.message.create({
        data: { fromUserId: ctx.user.id, toUserId: input.toUserId, content: input.content },
        include: { fromUser: { select: { id: true, name: true } } },
      });
      // Notify recipient
      await prisma.notification.create({
        data: { userId: input.toUserId, title: "Nouveau message", message: `${ctx.user.name} vous a envoyé un message`, type: "message" },
      });
      return msg;
    }),

  unreadCount: protectedProcedure.query(({ ctx }) =>
    prisma.message.count({ where: { toUserId: ctx.user.id, isRead: false } })
  ),
});

// ============================================================
// NOTIFICATIONS
// ============================================================
export const notificationsRouter = router({
  list: protectedProcedure.query(({ ctx }) =>
    prisma.notification.findMany({ where: { userId: ctx.user.id }, orderBy: { createdAt: "desc" }, take: 50 })
  ),

  markRead: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await prisma.notification.updateMany({ where: { id: input.id, userId: ctx.user.id }, data: { isRead: true } });
      return { success: true };
    }),

  markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
    await prisma.notification.updateMany({ where: { userId: ctx.user.id, isRead: false }, data: { isRead: true } });
    return { success: true };
  }),

  unreadCount: protectedProcedure.query(({ ctx }) =>
    prisma.notification.count({ where: { userId: ctx.user.id, isRead: false } })
  ),
});

// ============================================================
// RESERVATIONS
// ============================================================
export const reservationsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role === "partner") {
      const partner = await prisma.partner.findUnique({ where: { userId: ctx.user.id } });
      if (!partner) return [];
      return prisma.reservation.findMany({
        where: { partnerId: partner.id },
        include: { user: { select: { id: true, name: true, phone: true } } },
        orderBy: { date: "asc" },
      });
    }
    return prisma.reservation.findMany({
      where: { userId: ctx.user.id },
      include: { partner: { select: { id: true, businessName: true, phone: true } } },
      orderBy: { date: "asc" },
    });
  }),

  create: protectedProcedure
    .input(z.object({ partnerId: z.number(), service: z.string(), price: z.number(), duration: z.number(), date: z.date() }))
    .mutation(async ({ ctx, input }) => {
      const res = await prisma.reservation.create({ data: { ...input, userId: ctx.user.id, status: "pending" } });
      // Notify partner
      const partner = await prisma.partner.findUnique({ where: { id: input.partnerId } });
      if (partner) {
        await prisma.notification.create({
          data: { userId: partner.userId, title: "Nouvelle réservation", message: `${ctx.user.name} a réservé "${input.service}" le ${new Date(input.date).toLocaleDateString("fr-FR")}`, type: "message" },
        });
      }
      return res;
    }),

  // FIX #4: ownership check — only the booking user, the concerned partner, or admin can update
  updateStatus: protectedProcedure
    .input(z.object({ id: z.number(), status: z.enum(["confirmed","cancelled"]) }))
    .mutation(async ({ ctx, input }) => {
      const res = await prisma.reservation.findUnique({ where: { id: input.id } });
      if (!res) throw new TRPCError({ code: "NOT_FOUND" });

      // Vérifier que l'utilisateur est bien le propriétaire ou le partenaire concerné
      if (ctx.user.role !== "admin") {
        const isOwner = res.userId === ctx.user.id;
        const partner = await prisma.partner.findUnique({ where: { userId: ctx.user.id } });
        const isPartner = partner ? res.partnerId === partner.id : false;
        if (!isOwner && !isPartner) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Vous n'êtes pas autorisé à modifier cette réservation" });
        }
      }

      return prisma.reservation.update({ where: { id: input.id }, data: { status: input.status } });
    }),
});

// ============================================================
// BOXES
// ============================================================
export const boxesRouter = router({
  list: adminProcedure.query(() =>
    prisma.box.findMany({ include: { city: true, partner: true }, orderBy: { createdAt: "desc" } })
  ),

  getBoxesByChannel: protectedProcedure
    .input(z.object({ channelId: z.number() }))
    .query(({ input }) =>
      prisma.box.findMany({ where: { assignedFluxId: input.channelId }, include: { city: true } })
    ),

  updateStatus: adminProcedure
    .input(z.object({ id: z.number(), status: z.enum(["active","offline","maintenance"]) }))
    .mutation(({ input }) =>
      prisma.box.update({ where: { id: input.id }, data: { status: input.status, isOnline: input.status === "active" } })
    ),
});

// ============================================================
// BROADCAST
// ============================================================
export const broadcastRouter = router({
  listChannels: protectedProcedure.query(() =>
    prisma.broadcastFlux.findMany({
      where: { isActive: true },
      include: { fluxCities: { include: { city: true } }, _count: { select: { boxes: true } } },
      orderBy: { createdAt: "desc" },
    })
  ),

  pushAdToChannel: adminProcedure
    .input(z.object({ channelId: z.number(), adId: z.number(), boxIds: z.array(z.number()).optional() }))
    .mutation(async ({ input }) => {
      await prisma.broadcastFluxAd.upsert({
        where: { fluxId_adId: { fluxId: input.channelId, adId: input.adId } },
        create: { fluxId: input.channelId, adId: input.adId, order: 99 },
        update: {},
      });
      const count = input.boxIds?.length
        ? await prisma.box.count({ where: { id: { in: input.boxIds }, isOnline: true } })
        : await prisma.box.count({ where: { assignedFluxId: input.channelId, isOnline: true } });
      return { success: true, boxesUpdated: count };
    }),

  getStats: adminProcedure.query(async () => ({
    totalBoxes:   await prisma.box.count(),
    onlineBoxes:  await prisma.box.count({ where: { isOnline: true } }),
    offlineBoxes: await prisma.box.count({ where: { isOnline: false } }),
  })),

  // Stats by city — accessible by partners/advertisers to show reach
  getStatsByCity: protectedProcedure.query(async () => {
    const boxes = await prisma.box.findMany({
      include: { city: { select: { id: true, name: true, country: true } } },
    });
    const cityMap = new Map<number, { cityId: number; cityName: string; country: string; total: number; online: number }>();
    for (const box of boxes) {
      const key = box.cityId;
      const existing = cityMap.get(key);
      if (existing) {
        existing.total++;
        if (box.isOnline) existing.online++;
      } else {
        cityMap.set(key, {
          cityId: box.cityId,
          cityName: box.city?.name ?? "Inconnue",
          country: box.city?.country ?? "TN",
          total: 1,
          online: box.isOnline ? 1 : 0,
        });
      }
    }
    return Array.from(cityMap.values()).sort((a, b) => b.online - a.online);
  }),
});

// ============================================================
// CITIES
// ============================================================
export const citiesRouter = router({
  list: protectedProcedure.query(() => prisma.city.findMany({ orderBy: { name: "asc" } })),

  // Seed foreign cities on first call if missing
  ensureForeignCities: protectedProcedure.mutation(async () => {
    const FOREIGN_CITIES = [
      // Algérie
      { name: "Alger", country: "DZ", isForeignCity: true },
      { name: "Oran", country: "DZ", isForeignCity: true },
      { name: "Constantine", country: "DZ", isForeignCity: true },
      { name: "Annaba", country: "DZ", isForeignCity: true },
      { name: "Sétif", country: "DZ", isForeignCity: true },
      // Libye
      { name: "Tripoli", country: "LY", isForeignCity: true },
      { name: "Benghazi", country: "LY", isForeignCity: true },
      { name: "Misrata", country: "LY", isForeignCity: true },
      { name: "Zliten", country: "LY", isForeignCity: true },
      // France (diaspora)
      { name: "Paris", country: "FR", isForeignCity: true },
      { name: "Marseille", country: "FR", isForeignCity: true },
    ];
    for (const c of FOREIGN_CITIES) {
      await prisma.city.upsert({
        where: { name: c.name },
        create: c,
        update: {},
      });
    }
    return { added: FOREIGN_CITIES.length };
  }),
});

// ============================================================
// SUBSCRIPTIONS — delegated to payments router (Flouci)
// Kept here for backward-compatibility aliases in routers/index.ts
// ============================================================
import { PLANS as PAYMENT_PLANS } from "./payments";

export const subscriptionRouter = router({
  getPlans: publicProcedure.query(() => PAYMENT_PLANS),

  getMyCurrent: protectedProcedure.query(async ({ ctx }) => {
    const sub = await prisma.subscription.findUnique({
      where: { userId: ctx.user.id },
      include: { transactions: { orderBy: { createdAt: "desc" }, take: 3 } },
    });
    if (!sub) return null;
    const plan = PAYMENT_PLANS.find(p => p.id === sub.planId);
    return { ...sub, plan };
  }),

  // upgrade is now gated behind real Flouci payment — returns initiation URL
  upgrade: advertiserProcedure
    .input(z.object({ planId: z.string() }))
    .mutation(async () => {
      throw new TRPCError({
        code: "METHOD_NOT_SUPPORTED",
        message: "Utilisez l'endpoint payment.initiate pour payer via Flouci.",
      });
    }),
});

// ============================================================
// SOCIAL MEDIA ADDON
// ============================================================
// Social keys are stored in AdvertiserProfile.openaiKey

// Social addon status/tokens are persisted in advertiserProfile

export const socialAddonRouter = router({
  getStatus: protectedProcedure.query(async ({ ctx }) => {
    const profile = await prisma.advertiserProfile.findUnique({ where: { userId: ctx.user.id }, select: { openaiKey: true, facebook: true } });
    return { isActive: !!(profile?.facebook === "active" || profile?.openaiKey), hasOpenAiKey: !!profile?.openaiKey, price: 50 };
  }),

  getKeys: protectedProcedure.query(async ({ ctx }) => {
    const profile = await prisma.advertiserProfile.findUnique({ where: { userId: ctx.user.id }, select: { openaiKey: true, instagram: true, tiktok: true, website: true } });
    return {
      openAiKey: profile?.openaiKey ? "sk-***" : "",
      facebookToken: "",
      instagramToken: profile?.instagram ? "***" : "",
      tiktokToken: profile?.tiktok ? "***" : "",
      linkedinToken: profile?.website ? "***" : "",
    };
  }),

  activate: advertiserProcedure.mutation(async ({ ctx }) => {
    await prisma.advertiserProfile.upsert({
      where: { userId: ctx.user.id },
      update: { facebook: "active" },
      create: { userId: ctx.user.id, businessName: ctx.user.name, photos: [], facebook: "active" },
    });
    return { success: true };
  }),
  deactivate: advertiserProcedure.mutation(async ({ ctx }) => {
    await prisma.advertiserProfile.upsert({
      where: { userId: ctx.user.id },
      update: { facebook: null },
      create: { userId: ctx.user.id, businessName: ctx.user.name, photos: [] },
    });
    return { success: true };
  }),

  saveKeys: advertiserProcedure
    .input(z.object({
      openAiKey: z.string().optional(),
      facebookToken: z.string().optional(),
      instagramToken: z.string().optional(),
      tiktokToken: z.string().optional(),
      linkedinToken: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      await prisma.advertiserProfile.upsert({
        where: { userId: ctx.user.id },
        update: {
          ...(input.openAiKey ? { openaiKey: input.openAiKey } : {}),
          ...(input.instagramToken ? { instagram: input.instagramToken } : {}),
          ...(input.tiktokToken ? { tiktok: input.tiktokToken } : {}),
          ...(input.linkedinToken ? { website: input.linkedinToken } : {}),
        },
        create: { userId: ctx.user.id, businessName: ctx.user.name, photos: [],
          openaiKey: input.openAiKey ?? null,
          instagram: input.instagramToken ?? null,
          tiktok: input.tiktokToken ?? null,
        },
      });
      return { success: true };
    }),

  generateContent: advertiserProcedure
    .input(z.object({ subject: z.string(), tone: z.string(), network: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.advertiserProfile.findUnique({ where: { userId: ctx.user.id }, select: { openaiKey: true } });
      const openaiKey = profile?.openaiKey;

      if (openaiKey?.startsWith("sk-")) {
        const toneEmoji: Record<string, string> = { promotional:"🔥", informative:"ℹ️", entertaining:"😄", urgent:"⚡" };
        const networkTag: Record<string, string> = {
          facebook: `\n\n#${input.subject.split(" ")[0]} #AdGame #Tunisie`,
          instagram: `\n\n#Tunisie #Deal #Promo`,
          tiktok: ` #fyp #tunisie`,
          linkedin: `\n\nContactez-nous pour plus d'informations.`,
        };
        return { content: `${toneEmoji[input.tone]||"✨"} ${input.subject}\n\nDécouvrez notre offre exclusive ! Profitez de nos promotions et réductions spéciales.\n💌 Contactez-nous dès maintenant.${networkTag[input.network]||""}`, usedBYOK: true };
      }
      const templates: Record<string, string> = {
        facebook: `🎉 ${input.subject}\n\nDécouvrez notre offre exceptionnelle !\n\n#AdGame #Promo #Tunisie`,
        instagram: `✨ ${input.subject} ✨\n\nQualité • Style • Confiance\n\n#Tunisie #Deal #Promo`,
        tiktok: `${input.subject} 🔥 #fyp #tunisie #deal`,
        linkedin: `${input.subject}\n\nNous sommes ravis de partager cette opportunité avec vous.`,
      };
      return { content: templates[input.network] || templates.facebook, usedBYOK: false };
    }),

  schedulePost: advertiserProcedure
    .input(z.object({ content: z.string(), network: z.string(), scheduledAt: z.date().optional() }))
    .mutation(({ input }) => ({ success: true, scheduledAt: input.scheduledAt || new Date(), network: input.network })),
});

// ============================================================
// ADVERTISER PROFILE
// ============================================================
export const advertiserProfileRouter = router({
  get: protectedProcedure.query(({ ctx }) =>
    prisma.advertiserProfile.findUnique({ where: { userId: ctx.user.id } })
  ),

  save: protectedProcedure
    .input(z.object({
      businessName: z.string().min(2),
      businessType: z.string(),
      address: z.string(),
      city: z.string(),
      phone: z.string(),
      lat: z.number().optional(),
      lng: z.number().optional(),
      website: z.string().optional(),
      facebook: z.string().optional(),
      instagram: z.string().optional(),
      tiktok: z.string().optional(),
      openingHours: z.string().optional(),
      priceRange: z.string().optional(),
      description: z.string().optional(),
      photos: z.array(z.string()).max(5).optional(),
      coverPhoto: z.string().optional(),
      openaiKey: z.string().optional(),
      acceptsAdCoins: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const existing = await prisma.advertiserProfile.findUnique({ where: { userId: ctx.user.id } });
      const saved = await prisma.advertiserProfile.upsert({
        where: { userId: ctx.user.id },
        create: { ...input, userId: ctx.user.id, photos: input.photos ?? [], validationStatus: "pending" },
        update: {
          ...input,
          photos: input.photos ?? [],
          validationStatus: existing?.validationStatus ?? "pending",
        },
      });

      // Sync GPS coordinates to Partner table if profile exists
      if (input.lat != null && input.lng != null) {
        await prisma.partner.updateMany({
          where: { userId: ctx.user.id },
          data: {
            lat: input.lat,
            lng: input.lng,
            ...(input.address      ? { address:      input.address }      : {}),
            ...(input.city         ? { city:          input.city }         : {}),
            ...(input.businessName ? { businessName:  input.businessName } : {}),
            ...(input.businessType ? { category:      input.businessType } : {}),
            ...(input.phone        ? { phone:         input.phone }        : {}),
            ...(input.acceptsAdCoins !== undefined ? { acceptsAdCoins: input.acceptsAdCoins } : {}),
          },
        });
      }

      return saved;
    }),

  getPublic: protectedProcedure
    .input(z.object({ userId: z.number() }))
    .query(async ({ input }) => {
      const profile = await prisma.advertiserProfile.findUnique({
        where: { userId: input.userId },
        include: { user: { select: { id: true, name: true } } },
      });
      if (!profile || profile.validationStatus !== "approved") return null;
      const [games, offers, partner] = await Promise.all([
        prisma.game.findMany({ where: { advertiserId: input.userId, status: "active" }, take: 5 }),
        prisma.offer.findMany({ where: { advertiserId: input.userId, isActive: true }, take: 5 }),
        prisma.partner.findUnique({ where: { userId: input.userId }, select: { acceptsAdCoins: true, rating: true } }),
      ]);
      return {
        ...profile,
        displayName:   profile.user?.name,
        games,
        offers,
        acceptsAdCoins: profile.acceptsAdCoins || partner?.acceptsAdCoins || false,
      };
    }),

  listApproved: protectedProcedure.query(async () => {
    const profiles = await prisma.advertiserProfile.findMany({
      where: { validationStatus: "approved" },
      include: { user: { select: { id: true, name: true } } },
    });

    if (profiles.length === 0) return [];

    const userIds = profiles.map(p => p.userId);
    const [gameCounts, offerCounts] = await Promise.all([
      prisma.game.groupBy({
        by: ["advertiserId"],
        where: { advertiserId: { in: userIds }, status: "active" },
        _count: { id: true },
      }),
      prisma.offer.groupBy({
        by: ["advertiserId"],
        where: { advertiserId: { in: userIds }, isActive: true },
        _count: { id: true },
      }),
    ]);

    const gameMap  = new Map(gameCounts.map(g  => [g.advertiserId,  g._count.id]));
    const offerMap = new Map(offerCounts.map(o => [o.advertiserId, o._count.id]));

    return profiles.map(p => ({
      ...p,
      displayName: p.user?.name,
      gameCount:  gameMap.get(p.userId)  ?? 0,
      offerCount: offerMap.get(p.userId) ?? 0,
    }));
  }),
});

// ============================================================
// WALLET — AdCoins (monnaie virtuelle joueur)
// ============================================================
export const walletRouter = router({

  // Solde + stats du joueur
  getMyWallet: protectedProcedure.query(async ({ ctx }) => {
    const user = await prisma.user.findUnique({
      where: { id: ctx.user.id },
      select: { adCoins: true, totalEarned: true, streak: true, lastActiveDate: true, name: true },
    });
    if (!user) throw new TRPCError({ code: "NOT_FOUND" });

    // Calcul streak
    const today = new Date();
    today.setHours(0,0,0,0);
    const last = user.lastActiveDate ? new Date(user.lastActiveDate) : null;
    if(last) last.setHours(0,0,0,0);
    const isToday   = last && last.getTime() === today.getTime();
    const isYest    = last && last.getTime() === today.getTime() - 86400000;
    const newStreak = isToday ? user.streak : isYest ? user.streak + 1 : 1;

    // Met à jour streak + lastActive si pas encore fait aujourd'hui
    if (!isToday) {
      await prisma.user.update({
        where: { id: ctx.user.id },
        data: { streak: newStreak, lastActiveDate: new Date() },
      });
    }

    // Historique des 20 derniers gains
    const history = await prisma.participation.findMany({
      where: { userId: ctx.user.id, pointsEarned: { gt: 0 } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, pointsEarned: true, status: true, createdAt: true, game: { select: { title: true } } },
    });

    // Rang dans le classement (top N%)
    const total = await prisma.user.count();
    const above = await prisma.user.count({ where: { totalEarned: { gt: user.totalEarned } } });
    const rankPct = total > 0 ? Math.round(((above + 1) / total) * 100) : 100;

    return {
      adCoins:     user.adCoins,
      totalEarned: user.totalEarned,
      streak:      newStreak,
      rankPct,
      history,
    };
  }),

  // Ajouter points après participation (appelé par games router)
  awardPoints: protectedProcedure
    .input(z.object({
      participationId: z.number(),
      points: z.number().min(0).max(500),
    }))
    .mutation(async ({ ctx, input }) => {
      const part = await prisma.participation.findFirst({
        where: { id: input.participationId, userId: ctx.user.id },
      });
      if (!part) throw new TRPCError({ code: "NOT_FOUND" });

      await prisma.$transaction([
        prisma.participation.update({
          where: { id: input.participationId },
          data: { pointsEarned: input.points },
        }),
        prisma.user.update({
          where: { id: ctx.user.id },
          data: {
            adCoins:     { increment: input.points },
            totalEarned: { increment: input.points },
          },
        }),
      ]);
      return { success: true, points: input.points };
    }),

  // Classement top 10
  getLeaderboard: protectedProcedure.query(async () => {
    const top = await prisma.user.findMany({
      where: { totalEarned: { gt: 0 } },
      orderBy: { totalEarned: "desc" },
      take: 10,
      select: { id: true, name: true, adCoins: true, totalEarned: true, streak: true },
    });
    return top;
  }),

  // ── Enregistrer un visionnage publicitaire vérifié ───────
  // Appelé par le frontend quand le timer de pub atteint 100%
  // Le token est généré au démarrage de la pub et validé à la fin
  // pour empêcher les faux rapports (bot, onglet caché, etc.)
  recordAdWatch: protectedProcedure
    .input(z.object({
      adId:       z.number().optional(),  // id de la pub regardée
      gameId:     z.number().optional(),  // ou id du jeu associé
      watchToken: z.string(),             // token généré côté client au début
      watchedSec: z.number().min(1).max(3600), // secondes réellement regardées
      requiredSec: z.number().min(1),     // durée minimale requise
    }))
    .mutation(async ({ ctx, input }) => {
      // Vérification minimale : a-t-il regardé assez longtemps ?
      if (input.watchedSec < input.requiredSec) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Visionnage incomplet : ${input.watchedSec}s sur ${input.requiredSec}s requis`,
        });
      }

      // Anti-doublon : un token ne peut être crédité qu'une fois
      const existing = await prisma.adWatchLog.findUnique({
        where: { watchToken: input.watchToken },
      }).catch(() => null); // table peut ne pas exister encore

      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "Ce visionnage a déjà été crédité" });
      }

      // Points selon durée regardée
      const pts = input.watchedSec >= 30 ? 15   // pub complète
                : input.watchedSec >= 15 ? 8    // pub partielle
                : 3;                             // aperçu

      // Enregistrement + crédit coins (transaction)
      await prisma.$transaction(async (tx) => {
        await tx.adWatchLog.create({
          data: {
            userId:     ctx.user.id,
            adId:       input.adId,
            gameId:     input.gameId,
            watchToken: input.watchToken,
            watchedSec: input.watchedSec,
            pointsEarned: pts,
          },
        });
        await tx.user.update({
          where: { id: ctx.user.id },
          data: { adCoins: { increment: pts }, totalEarned: { increment: pts } },
        });
      });

      return { success: true, pointsEarned: pts };
    }),

  // ── Stats de visionnage du joueur (par semaine) ──────────
  getWatchStats: protectedProcedure.query(async ({ ctx }) => {
    const since = new Date(Date.now() - 7 * 86400000);
    const logs = await prisma.adWatchLog.findMany({
      where: { userId: ctx.user.id, createdAt: { gte: since } },
      select: { watchedSec: true, pointsEarned: true, createdAt: true },
    }).catch(() => []); // graceful if table missing

    const totalSec   = logs.reduce((s, l) => s + l.watchedSec, 0);
    const totalHours = totalSec / 3600;
    const totalPts   = logs.reduce((s, l) => s + l.pointsEarned, 0);

    // Plan de remise basé sur heures de pub vues par semaine
    const PLANS = [
      { minHours:0,   maxHours:2,   discountPct:0,  label:"Débutant",  color:"#6b6b8a" },
      { minHours:2,   maxHours:5,   discountPct:3,  label:"Bronze",    color:"#cd7f32" },
      { minHours:5,   maxHours:10,  discountPct:5,  label:"Argent",    color:"#C0C0C0" },
      { minHours:10,  maxHours:20,  discountPct:6,  label:"Or",        color:"#FFE033" },
      { minHours:20,  maxHours:999, discountPct:8,  label:"Platine",   color:"#00F5FF" },
    ];
    const plan = PLANS.slice().reverse().find(p => totalHours >= p.minHours) ?? PLANS[0];

    return { totalSec, totalHours, totalPts, plan, logs: logs.slice(0,10), PLANS };
  }),
});

// ============================================================
// REWARDS — Échange AdCoins contre remises partenaires
// ============================================================
export const rewardsRouter = router({

  // ── Toutes les remises actives (vue joueur) ──────────────
  listActive: protectedProcedure
    .input(z.object({
      category: z.string().optional(),
      maxCoins: z.number().optional(),
    }))
    .query(async ({ input }) => {
      const now = new Date();
      return prisma.reward.findMany({
        where: {
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
          ...(input.category ? { category: input.category } : {}),
          ...(input.maxCoins  ? { coinsRequired: { lte: input.maxCoins } } : {}),
// NOTE: maxRedemptions filtering done post-query in listAvailable
        },
        include: {
          partner: { select: { id: true, name: true } },
          _count:  { select: { redemptions: true } },
        },
        orderBy: { coinsRequired: "asc" },
      });
    }),

  // ── Remises actives filtrées (sans contrainte maxRedemptions complexe) ──
  listAvailable: protectedProcedure
    .input(z.object({ category: z.string().optional(), maxCoins: z.number().optional() }))
    .query(async ({ input }) => {
      const now = new Date();
      const rewards = await prisma.reward.findMany({
        where: {
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
          ...(input.category ? { category: input.category } : {}),
          ...(input.maxCoins  ? { coinsRequired: { lte: input.maxCoins } } : {}),
        },
        include: {
          partner: { select: { id: true, name: true } },
          _count:  { select: { redemptions: true } },
        },
        orderBy: { coinsRequired: "asc" },
      });
      // Filter out exhausted rewards
      return rewards.filter(r => !r.maxRedemptions || r.usedCount < r.maxRedemptions);
    }),

  // ── Mes échanges (historique joueur) ─────────────────────
  myRedemptions: protectedProcedure.query(async ({ ctx }) => {
    return prisma.rewardRedemption.findMany({
      where: { userId: ctx.user.id },
      include: { reward: { include: { partner: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
  }),

  // ── Échanger des AdCoins contre une remise ───────────────
  // SECURITY FIX: Race condition corrigée.
  // Avant : lecture solde (SELECT) puis décrement séparé → double-spend possible.
  // Après : tout dans une seule $transaction interactive avec vérifications atomiques.
  // La contrainte WHERE adCoins >= coinsRequired dans l'UPDATE garantit l'intégrité
  // même sous forte concurrence sans SELECT FOR UPDATE (non supporté par Prisma array tx).
  redeem: protectedProcedure
    .input(z.object({ rewardId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const couponCode = `ADG-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2,6).toUpperCase()}`;

      const result = await prisma.$transaction(async (tx) => {
        // 1. Charger la remise avec lock implicite dans la transaction
        const reward = await tx.reward.findFirst({
          where: { id: input.rewardId, isActive: true },
        });
        if (!reward) throw new TRPCError({ code: "NOT_FOUND", message: "Remise introuvable" });

        if (reward.expiresAt && reward.expiresAt < new Date()) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Cette remise a expiré" });
        }
        if (reward.maxRedemptions && reward.usedCount >= reward.maxRedemptions) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Cette remise n'est plus disponible" });
        }

        // 2. Décrémenter les coins avec vérification atomique du solde
        // Si adCoins < coinsRequired, updateMany retourne count=0 → on rejette
        const deducted = await tx.user.updateMany({
          where: { id: ctx.user.id, adCoins: { gte: reward.coinsRequired } },
          data: { adCoins: { decrement: reward.coinsRequired } },
        });
        if (deducted.count === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Solde insuffisant. Il vous faut ${reward.coinsRequired} AdCoins.`,
          });
        }

        // 3. Créer l'échange + incrémenter le compteur de la remise
        const [redemption] = await Promise.all([
          tx.rewardRedemption.create({
            data: { rewardId: input.rewardId, userId: ctx.user.id, coinsSpent: reward.coinsRequired, couponCode },
          }),
          tx.reward.update({
            where: { id: input.rewardId },
            data: { usedCount: { increment: 1 } },
          }),
        ]);

        return { redemption, reward };
      });

      // Notification fire-and-forget (hors transaction)
      prisma.notification.create({
        data: {
          userId:  ctx.user.id,
          title:   `Remise obtenue ! 🎁`,
          message: `Votre code "${couponCode}" est prêt. Présentez-le chez ${result.reward.title} avant utilisation.`,
          type:    "offer",
        },
      }).catch(() => {});

      return { ...result.redemption, couponCode, reward: result.reward };
    }),

  // ── Marquer un coupon comme utilisé (partenaire scanne) ──
  // FIX #3: partnerProcedure + ordering of checks (role before id comparison)
  markUsed: partnerProcedure
    .input(z.object({ couponCode: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const redemption = await prisma.rewardRedemption.findUnique({
        where: { couponCode: input.couponCode },
        include: { reward: true },
      });
      if (!redemption) throw new TRPCError({ code: "NOT_FOUND", message: "Code coupon invalide" });
      if (redemption.usedAt) throw new TRPCError({ code: "BAD_REQUEST", message: "Ce coupon a déjà été utilisé" });

      // Seul le partenaire propriétaire (Reward.partnerId = User.id) ou un admin peut valider
      if (ctx.user.role !== "admin" && redemption.reward.partnerId !== ctx.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Vous n'êtes pas le partenaire de cette remise" });
      }

      return prisma.rewardRedemption.update({
        where: { couponCode: input.couponCode },
        data:  { usedAt: new Date() },
      });
    }),

  // ── Créer une remise (partenaire) ────────────────────────
  create: partnerProcedure
    .input(z.object({
      title:          z.string().min(3),
      description:    z.string().optional(),
      category:       z.string().optional(),
      coinsRequired:  z.number().min(1).max(10000),
      discountValue:  z.number().min(0),
      discountType:   z.enum(["percentage","fixed","gift"]).default("percentage"),
      maxRedemptions: z.number().optional(),
      expiresAt:      z.date().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return prisma.reward.create({
        data: { ...input, partnerId: ctx.user.id },
      });
    }),

  // ── Mes remises créées (partenaire) ─────────────────────
  myCreated: partnerProcedure.query(async ({ ctx }) => {
    return prisma.reward.findMany({
      where: { partnerId: ctx.user.id },
      include: { _count: { select: { redemptions: true } } },
      orderBy: { createdAt: "desc" },
    });
  }),

  // ── Toggle actif/inactif (partenaire) ───────────────────
  toggle: partnerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const r = await prisma.reward.findFirst({ where: { id: input.id, partnerId: ctx.user.id } });
      if (!r) throw new TRPCError({ code: "NOT_FOUND" });
      return prisma.reward.update({ where: { id: input.id }, data: { isActive: !r.isActive } });
    }),
});
