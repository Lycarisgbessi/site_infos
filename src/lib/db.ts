import { PrismaClient } from "@prisma/client";

/**
 * Client Prisma singleton (§03 lib/db.ts).
 * En production PostgreSQL : DATABASE_URL (pool PgBouncer) pour le trafic
 * applicatif, DIRECT_DATABASE_URL pour les migrations (§04).
 *
 * Résilience Neon (§17) — l'offre gratuite auto-suspend la base après
 * 5 min d'inactivité ; le réveil (cold start) peut faire échouer LA
 * PREMIÈRE requête. Chaque requête est donc relancée UNE fois après
 * 1,2 s sur erreur transitoire de connexion : le site se répare tout
 * seul, sans ping ni dépendance à une machine — lecteurs et admins ne
 * voient jamais l'échec du réveil.
 */

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const TRANSIENT_DB_PATTERN =
  /can'?t reach database server|server has closed the connection|connection terminated|connection reset|reset by peer|ECONNRESET|ETIMEDOUT|ECONNREFUSED|too many connections|timed out fetching a new connection/i;

function isTransientDbError(error: unknown): boolean {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code: unknown }).code);
    // P1001 : base injoignable (réveil) · P1008 : opération timed out
    // P2024 : timeout d'obtention de connexion (pool)
    if (code === "P1001" || code === "P1008" || code === "P2024") return true;
  }
  return error instanceof Error && TRANSIENT_DB_PATTERN.test(error.message);
}

const RETRY_DELAYS_MS = [1200, 3000, 5000]; // ~9 s de couverture cumulée :
// un réveil Neon (cold start) dure 0,5–2 s, mais une indisponibilité
// passagère peut durer plusieurs secondes — trois relances max.
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function newClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === "production" ? ["error"] : ["error", "warn"],
  });
}

const base = globalForPrisma.prisma ?? newClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = base;

export const db = base.$extends({
  query: {
    $allModels: {
      async $allOperations({ args, query }) {
        for (let attempt = 0; ; attempt += 1) {
          try {
            return await query(args);
          } catch (error) {
            if (!isTransientDbError(error) || attempt >= RETRY_DELAYS_MS.length) throw error;
            await sleep(RETRY_DELAYS_MS[attempt]);
          }
        }
      },
    },
  },
});
