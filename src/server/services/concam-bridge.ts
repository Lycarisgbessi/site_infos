/**
 * ════════════════════════════════════════════════════════════════════
 * PONT CONCAM GESTION — SITE INFOS (infospro.net)
 * Transmission des commandes de service du guichet vers le logiciel
 * de gestion (unité Média-Presse). Appel serveur, clé en variable
 * d'environnement CONCAM_API_KEY, jamais bloquant pour le visiteur.
 * ════════════════════════════════════════════════════════════════════ */
const CONCAM_API_URL = "https://concam-gestion-mu.vercel.app";
const CONCAM_API_KEY = (process.env.CONCAM_API_KEY || "").trim();
const SITE_ID = "infopro";

export interface CommandeConcam {
  service: string;
  clientNom: string;
  clientEmail?: string;
  clientTel?: string;
  montant?: number;
  details?: string;
}

export async function transmettreCommandeConcam(c: CommandeConcam): Promise<boolean> {
  if (!CONCAM_API_KEY || !c.service || !c.clientNom) return false;
  try {
    const r = await fetch(`${CONCAM_API_URL}/api/ingest/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": CONCAM_API_KEY },
      body: JSON.stringify({ site: SITE_ID, ...c, montant: Math.round(c.montant || 0) }),
    });
    return r.ok;
  } catch {
    // CONCAM Gestion indisponible : la commande reste dans la base du site,
    // elle est visible dans l'admin du site et pourra être saisie manuellement.
    return false;
  }
}
