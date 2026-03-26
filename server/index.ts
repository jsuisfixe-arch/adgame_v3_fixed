import express from "express";
import crypto from "crypto";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "./routers";
import { createContext } from "./trpc";
import prisma from "./prisma";
import path from "path";

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const isProd = process.env.NODE_ENV === "production";

// ── Security headers ──────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: isProd ? undefined : false, // allow Vite HMR in dev
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

// ── Rate limiting ─────────────────────────────────────────────

// Global: 300 requests / 15 min per IP
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de requêtes. Réessayez dans quelques minutes." },
}));

// Auth routes: strict limit — 10 attempts / 15 min
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: "Trop de tentatives de connexion. Réessayez dans 15 minutes." },
  skipSuccessfulRequests: true,
});

// Participation: 30 / 10 min (prevents bots)
const participationLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  message: { error: "Trop de participations. Réessayez dans 10 minutes." },
});

// Apply specific limiters on tRPC routes that match auth/participate paths
app.use("/api/trpc/auth.login",         authLimiter);
app.use("/api/trpc/auth.forgotPassword", authLimiter);
app.use("/api/trpc/auth.register",      authLimiter);
app.use("/api/trpc/games.participate",  participationLimiter);

// ── Middleware ─────────────────────────────────────────────────
app.use(express.json({ limit: "10mb" })); // reduced from 50mb — use S3 for large files
app.use(cookieParser(process.env.SESSION_SECRET || "adgame-dev-secret-change-in-production"));
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true,
}));

// ── tRPC API ───────────────────────────────────────────────────
app.use(
  "/api/trpc",
  createExpressMiddleware({
    router: appRouter,
    createContext,
    onError: ({ path, error }) => {
      if (error.code !== "UNAUTHORIZED" && error.code !== "FORBIDDEN") {
        console.error(`❌ tRPC [${path}]:`, error.message);
      }
    },
  })
);

// ── Social Webhooks (Messenger · Instagram · WhatsApp · TikTok) ─
import socialWebhookRouter from "./webhooks/social";
import { startSocialWorker } from "./services/socialService";

app.use("/api/webhook", socialWebhookRouter);

// ── Flouci webhook (raw body required for signature check) ─────
// SECURITY FIX: Vérification HMAC-SHA256 de la signature Flouci.
// Sans ça, n'importe qui peut forger un webhook et activer un abonnement gratuitement.
// Flouci signe avec FLOUCI_APP_SECRET via X-Flouci-Signature (header).
app.post("/api/payments/flouci/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  try {
    // ── Vérification de signature ──────────────────────────────
    const appSecret = process.env.FLOUCI_APP_SECRET;
    if (appSecret) {
      const sig = req.headers["x-flouci-signature"] as string | undefined;
      if (!sig) {
        console.warn("[Flouci webhook] Missing signature header — rejected");
        return res.status(403).json({ error: "Missing signature" });
      }
      const expected = crypto
        .createHmac("sha256", appSecret)
        .update(req.body)
        .digest("hex");
      let valid = false;
      try { valid = crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)); } catch {}
      if (!valid) {
        console.warn("[Flouci webhook] Invalid signature — rejected");
        return res.status(403).json({ error: "Invalid signature" });
      }
    } else if (process.env.NODE_ENV === "production") {
      // En production sans secret configuré : rejeter par sécurité
      console.error("[Flouci webhook] FLOUCI_APP_SECRET not set — rejecting in production");
      return res.status(500).json({ error: "Payment webhook not configured" });
    }
    // ── Traitement du paiement ─────────────────────────────────
    const body = JSON.parse(req.body.toString());
    const paymentId: string = body?.payload?.payment_id || body?.payment_id;
    if (!paymentId) return res.status(400).json({ error: "Missing payment_id" });

    const { verifyFlouciPayment } = await import("./services/flouci");
    const verification = await verifyFlouciPayment(paymentId);

    if (verification.success && verification.status === "paid") {
      const tx = await prisma.paymentTransaction.findUnique({ where: { flouciPaymentId: paymentId } });
      if (!tx || tx.status === "paid") return res.json({ received: true });

      const { PLANS } = await import("./routers/payments");
      const plan = PLANS.find(p => p.id === tx.planId);
      if (!plan) return res.status(404).json({ error: "Plan not found" });

      const nextBillingDate = new Date(Date.now() + 30 * 24 * 3600 * 1000);
      const user = await prisma.user.findUnique({ where: { id: tx.userId } });

      await prisma.$transaction([
        prisma.paymentTransaction.update({
          where: { id: tx.id },
          data: { status: "paid", flouciReceiptId: verification.receiptId, paidAt: new Date() },
        }),
        prisma.subscription.upsert({
          where: { userId: tx.userId },
          create: {
            userId: tx.userId, planId: plan.id, planName: plan.name,
            amount: plan.price, status: "active", nextBillingDate, paidAt: new Date(),
            transactions: { connect: { id: tx.id } },
          },
          update: {
            planId: plan.id, planName: plan.name, amount: plan.price,
            status: "active", nextBillingDate, paidAt: new Date(),
            transactions: { connect: { id: tx.id } },
          },
        }),
      ]);

      if (user) {
        const { sendEmail, paymentSuccessEmail } = await import("./services/email");
        sendEmail({
          to: user.email,
          subject: `✅ Paiement confirmé — Plan ${plan.name}`,
          html: paymentSuccessEmail({
            userName: user.name, planName: plan.name, amount: plan.price,
            receiptId: verification.receiptId || "—",
            nextBillingDate: nextBillingDate.toLocaleDateString("fr-TN"),
          }),
        });
      }
    }

    res.json({ received: true });
  } catch (err) {
    console.error("Flouci webhook error:", err);
    res.status(500).json({ error: "Webhook processing failed" });
  }
});

// ── Health check (public — DB ping only, no business data) ───────
// SECURITY FIX: Suppression des compteurs métier de l'endpoint public.
// Les stats business sont déplacées vers /api/trpc/admin.getStats (auth requise).
app.get("/api/health", async (_, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: "error", message: "Database unreachable" });
  }
});

// ── Password reset redirect (dev + production) ─────────────────
app.get("/api/reset-link/:token", async (req, res) => {
  const { token } = req.params;
  const record = await prisma.passwordResetToken.findUnique({ where: { id: token } });
  if (!record || record.expiresAt < new Date()) return res.status(404).send("Token invalide ou expiré");
  res.redirect(`${process.env.CLIENT_URL || "http://localhost:5173"}/reset-password?token=${token}`);
});

// ── Clean expired sessions (every hour) ───────────────────────
setInterval(async () => {
  const deleted = await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  if (deleted.count > 0) console.log(`🧹 Cleaned ${deleted.count} expired sessions`);
}, 3600 * 1000);

// FIX #9: Clean old AdWatchLog entries (> 30 days) to prevent unbounded table growth
setInterval(async () => {
  const cutoff = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const deleted = await prisma.adWatchLog.deleteMany({ where: { createdAt: { lt: cutoff } } });
  if (deleted.count > 0) console.log(`🧹 Cleaned ${deleted.count} old AdWatchLog entries`);
}, 24 * 3600 * 1000);

// ── Static files (production) ──────────────────────────────────
if (isProd) {
  const clientDist = path.join(__dirname, "../client/dist");
  app.use(express.static(clientDist));
  app.get("*", (_, res) => res.sendFile(path.join(clientDist, "index.html")));
}

// ── Local video uploads (served in all envs) ───────────────────
// Used as fallback when CLOUDINARY_URL is not set.
// In production with Cloudinary, this directory will simply be empty.
import { mkdirSync } from "fs";
import { checkEmailConfig } from "./services/email";
const uploadsDir = path.join(process.cwd(), "uploads");
mkdirSync(uploadsDir, { recursive: true });
app.use("/uploads", express.static(uploadsDir));

// ── Start ──────────────────────────────────────────────────────
app.listen(PORT, async () => {
  try {
    await prisma.$connect();
    console.log("\n╔════════════════════════════════════════════╗");
    console.log("║         🎮 AdGame Pro — Serveur            ║");
    console.log("╚════════════════════════════════════════════╝");
    console.log(`\n  🌐 http://localhost:${PORT}`);
    console.log(`  📡 tRPC: http://localhost:${PORT}/api/trpc`);
    console.log(`  💊 Health: http://localhost:${PORT}/api/health`);
    console.log(`  💳 Flouci webhook: POST /api/payments/flouci/webhook`);
    console.log(`  📱 Social webhook: POST /api/webhook/meta|whatsapp|tiktok`);
    const dbHost = (process.env.DATABASE_URL ?? "localhost").includes("neon.tech")
      ? "Neon (serverless PostgreSQL)"
      : "PostgreSQL local";
    console.log(`  🗄️  Database: ${dbHost}\n`);
    checkEmailConfig();
    startSocialWorker(); // Worker planification posts sociaux
    if (!isProd) {
      console.log("  ⚠️  DEV MODE — emails logged to console, cookies not secure");
      console.log("  📧  Set RESEND_API_KEY or SMTP_* in .env for real emails\n");
    }
  } catch (e) {
    console.error("❌ Cannot connect to PostgreSQL. Set DATABASE_URL in .env");
  }
});

export default app;

