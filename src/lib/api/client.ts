"use client";

/**
 * Client fetch homogène pour le back-office : déplie l'enveloppe {data,meta}
 * (§07.1/§07.2) et transforme les erreurs {error:{code,message}} en exception
 * typée affichable (toast).
 *
 * Résilience (§17) : les erreurs TRANSITOIRES d'infrastructure sont relancées
 * une fois après 1 s — hiccup Neon (cold start après auto-suspend, cause
 * réelle des « 500 » aléatoires), passerelle 502/503/504, coupure réseau
 * brève. Sans relance, un simple hiccup affichait « Création refusée » ou
 * « Échec de l'enregistrement » et bloquait la rédaction. Politique :
 *  - erreur réseau / 502 / 503 / 504 → relancées pour TOUTES les méthodes ;
 *  - 500 interne → relancé pour TOUTES les méthodes, POST inclus. Le doublon
 *    éventuel (échec de l'audit APRÈS une écriture réussie sur la même base)
 *    est quasi impossible — la base qui vient de répondre pour l'écriture
 *    répond pour l'audit — et un brouillon dupliqué est bénin face à une
 *    création bloquée (les uploads média dédupliquent déjà par checksum).
 */

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

interface ApiEnvelope<T> {
  data?: T;
  meta?: Record<string, unknown>;
  error?: { code: string; message: string };
}

const RETRYABLE_STATUS = new Set([500, 502, 503, 504]);
const RETRY_DELAY_MS = 1000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function apiFetch<T>(
  url: string,
  init?: RequestInit & { json?: unknown }
): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const { json, ...rest } = init ?? {};
  const request: RequestInit = {
    ...rest,
    headers: {
      ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(rest.headers ?? {}),
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    cache: "no-store",
  };

  let response: Response;
  for (let attempt = 0; ; attempt += 1) {
    try {
      response = await fetch(url, request);
    } catch {
      // Échec réseau (hors-ligne, DNS, coupure brève) : le corps (JSON ou
      // FormData) est réutilisable — une relance unique est sûre.
      if (attempt === 0) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      throw new ApiError(
        0,
        "NETWORK",
        "Connexion au serveur impossible — vérifiez votre réseau puis réessayez."
      );
    }
    const retryable = RETRYABLE_STATUS.has(response.status);
    if (retryable && attempt === 0) {
      await sleep(RETRY_DELAY_MS);
      continue;
    }
    break;
  }

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.error) {
    throw new ApiError(
      response.status,
      payload?.error?.code ?? "UNKNOWN",
      payload?.error?.message ?? `Erreur ${response.status}`
    );
  }
  if (payload === null || payload.data === undefined) {
    throw new ApiError(response.status, "EMPTY", "Réponse vide du serveur.");
  }
  return { data: payload.data, meta: payload.meta };
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Erreur inconnue.";
}
