import { NextRequest, NextResponse } from 'next/server';

/**
 * ════════════════════════════════════════════════════════════════════
 * PONT VERS CONCAM GESTION — SITE INFOS (infospro.net)
 * - kind: "visite"   → incrémente les compteurs de visites du site
 * - kind: "commande" → transmet une commande passée sur le site
 * Flush automatique vers CONCAM Gestion toutes les 60 s (stats)
 * et transmission immédiate pour les commandes.
 * Clé : variable d'environnement CONCAM_API_KEY.
 * ════════════════════════════════════════════════════════════════════ */
const CONCAM_API_URL = 'https://concam-gestion-mu.vercel.app';
const CONCAM_API_KEY = process.env.CONCAM_API_KEY || '';
const SITE_ID = 'infopro';

interface Compteurs {
  visites: number;
  visiteurs: number;
  pagesVues: number;
  visiteursVus: Set<string>;
}
const g = globalThis as typeof globalThis & { __concamStats?: Compteurs; __concamTimer?: NodeJS.Timeout };
g.__concamStats ??= { visites: 0, visiteurs: 0, pagesVues: 0, visiteursVus: new Set<string>() };

function marquerVisite(visitId: string): boolean {
  const c = g.__concamStats!;
  if (c.visiteursVus.has(visitId)) return false;
  c.visiteursVus.add(visitId);
  c.visites += 1;
  c.visiteurs += 1;
  c.pagesVues += 1;
  return true;
}

async function flushStats(): Promise<void> {
  if (!CONCAM_API_KEY) return;
  const c = g.__concamStats!;
  if (c.visites === 0) return;
  const date = new Date().toISOString().slice(0, 10);
  try {
    await fetch(`${CONCAM_API_URL}/api/ingest/stats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': CONCAM_API_KEY },
      body: JSON.stringify({ site: SITE_ID, date, visites: c.visites, visiteurs: c.visiteurs, pagesVues: c.pagesVues, mode: 'delta' }),
    });
    // Compteurs transmis — on remet à zéro la période
    c.visites = 0;
    c.visiteurs = 0;
    c.pagesVues = 0;
  } catch {
    // Réseau indisponible : les compteurs attendent le prochain cycle.
  }
}

function demarrerTimer(): void {
  if (g.__concamTimer) return;
  g.__concamTimer = setInterval(() => { void flushStats(); }, 60_000);
  g.__concamTimer.unref?.();
}

export async function POST(req: NextRequest) {
  demarrerTimer();
  let body: any = {};
  try { body = await req.json(); } catch { /* corps vide */ }

  if (body.kind === 'visite') {
    // Serverless : la transmission part au plus tard à la visite suivante
    // (le timer 60 s ne vit que pendant une invocation chaude).
    await flushStats();
    const visitId = String(body.visitId || req.headers.get('x-forwarded-for') || req.headers.get('user-agent') || 'anonyme');
    const nouvelle = marquerVisite(visitId);
    return NextResponse.json({ ok: true, nouvelleVisite: nouvelle });
  }

  if (body.kind === 'commande') {
    const { service, clientNom, clientEmail, clientTel, montant, details } = body;
    if (!service || !clientNom) {
      return NextResponse.json({ error: 'Service et nom du client obligatoires.' }, { status: 400 });
    }
    if (!CONCAM_API_KEY) {
      return NextResponse.json({ error: 'Pont CONCAM non configuré (CONCAM_API_KEY manquant).' }, { status: 500 });
    }
    const r = await fetch(`${CONCAM_API_URL}/api/ingest/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': CONCAM_API_KEY },
      body: JSON.stringify({ site: SITE_ID, service, clientNom, clientEmail, clientTel, montant, details }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return NextResponse.json({ error: data.error || 'Transmission impossible.' }, { status: 502 });
    return NextResponse.json({ ok: true, message: 'Commande transmise à CONCAM SARL.' });
  }

  return NextResponse.json({ error: 'kind invalide (visite | commande).' }, { status: 400 });
}

export async function GET() {
  const c = g.__concamStats!;
  return NextResponse.json({ site: SITE_ID, visitesEnAttente: c.visites, pagesVuesEnAttente: c.pagesVues, cleConfiguree: !!CONCAM_API_KEY });
}
