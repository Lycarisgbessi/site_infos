import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const sessions = await db.$queryRawUnsafe(`
  SELECT created_at, user_agent, expires_at FROM sessions ORDER BY created_at DESC LIMIT 5`);
console.log("=== DERNIÈRES SESSIONS ===");
for (const s of sessions) console.log(`${s.created_at.toISOString()} | expire ${s.expires_at.toISOString()} | ${s.user_agent?.slice(0,60)}`);
const audits = await db.$queryRawUnsafe(`
  SELECT action, created_at FROM audit_log ORDER BY created_at DESC LIMIT 12`);
console.log("=== DERNIERS AUDITS ===");
for (const a of audits) console.log(`${a.created_at.toISOString()} | ${a.action}`);
const arts = await db.$queryRawUnsafe(`
  SELECT title, status, created_at FROM articles ORDER BY created_at DESC LIMIT 5`);
console.log("=== DERNIERS ARTICLES ===");
for (const a of arts) console.log(`${a.created_at.toISOString()} | ${a.status} | ${a.title.slice(0,40)}`);
await db.$disconnect();
