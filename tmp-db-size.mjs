import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const size = await db.$queryRawUnsafe(`SELECT pg_database_size(current_database()) AS bytes`);
const mb = (Number(size[0].bytes) / 1048576).toFixed(1);
console.log(`Taille totale de la base: ${mb} Mo (limite gratuite Neon ≈ 512 Mo)`);
const tables = await db.$queryRawUnsafe(`
  SELECT relname AS t, pg_total_relation_size(relid) AS b
  FROM pg_catalog.pg_statio_user_tables
  ORDER BY b DESC LIMIT 8`);
for (const t of tables) console.log(`  ${t.t}: ${(Number(t.b)/1048576).toFixed(1)} Mo`);
await db.$disconnect();
