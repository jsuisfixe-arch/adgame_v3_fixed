import { PrismaClient } from "@prisma/client";

// ── FIX #5: Remplace le pattern Object.assign (non-fiable sur les prototypes de classe)
// par un Proxy transparent qui délègue toutes les opérations vers le client actif.
// Cela permet de démarrer avec le client standard synchrone, puis de passer
// silencieusement au client Neon (avec adapter HTTP) une fois qu'il est prêt.

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createStandardClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development"
      ? ["query", "warn", "error"]
      : ["warn", "error"],
  });
}

async function createNeonClient(): Promise<PrismaClient> {
  try {
    const { neon }             = await import("@neondatabase/serverless");
    const { PrismaNeon }       = await import("@prisma/adapter-neon");
    const { PrismaClient: PC } = await import("@prisma/client");

    const sql     = neon(process.env.DATABASE_URL!);
    const adapter = new PrismaNeon(sql);

    return new PC({
      adapter,
      log: process.env.NODE_ENV === "development"
        ? ["warn", "error"]
        : ["warn", "error"],
    }) as unknown as PrismaClient;
  } catch {
    console.warn("[prisma] @neondatabase/serverless not found, using standard client");
    return createStandardClient();
  }
}

// activeClient est la référence mutable — le Proxy lit toujours depuis elle.
let activeClient: PrismaClient = globalForPrisma.prisma ?? createStandardClient();

// Proxy transparent : toutes les propriétés/méthodes sont lues depuis activeClient
// au moment de l'appel, pas au moment de l'import.
const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const value = (activeClient as any)[prop];
    if (typeof value === "function") return value.bind(activeClient);
    return value;
  },
  set(_target, prop, value) {
    (activeClient as any)[prop] = value;
    return true;
  },
});

// Si on est sur Neon, remplacer activeClient dès que l'adapter async est prêt
if ((process.env.DATABASE_URL ?? "").includes("neon.tech")) {
  createNeonClient()
    .then((client) => {
      activeClient = client;
      if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = client;
      console.log("[prisma] Neon serverless adapter activé");
    })
    .catch((err) => {
      console.warn("[prisma] Neon adapter init failed, keeping standard client:", err);
    });
}

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = activeClient;
}

export { prisma };
export default prisma;
