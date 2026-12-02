import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Sonde de disponibilité (§17 — exploitation) : requête minimale en base.
 * Cible du ping anti-suspension Neon (cron externe / monitoring) — la base
 * s'endort après 5 min d'inactivité sur l'offre gratuite ; un ping régulier
 * la maintient réveillée. Rien d'autre : pas d'audit, pas de lecture métier.
 */
export async function GET() {
  try {
    await db.$queryRawUnsafe("SELECT 1");
    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { ok: false },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
