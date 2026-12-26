import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
// Clusters de création : le seed écrit des dates figées distinctes du travail réel
const rows = await db.$queryRawUnsafe(`
  SELECT DATE_TRUNC('hour', created_at) AS heure, COUNT(*) AS n,
         MIN(created_at) AS premiere, MAX(created_at) AS derniere
  FROM articles WHERE deleted_at IS NULL
  GROUP BY 1 ORDER BY premiere`);
console.log("=== CLUSTERS DE CRÉATION (articles non supprimés) ===");
for (const r of rows) console.log(`${r.heure.toISOString()} | ${r.n} article(s)`);
const detail = await db.$queryRawUnsafe(`
  SELECT id, title, status, created_at, published_at FROM articles
  WHERE deleted_at IS NULL ORDER BY created_at`);
console.log("\n=== DÉTAIL (id | créé | statut | titre) ===");
for (const a of detail) console.log(`${a.id} | ${a.created_at.toISOString().slice(0,16)} | ${a.status} | ${a.title.slice(0,60)}`);
await db.$disconnect();
