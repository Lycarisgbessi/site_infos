"use client";

/**
 * Client fetch homogène pour le back-office : déplie l'enveloppe {data,meta}
 * (§07.1/§07.2) et transforme les erreurs {error:{code,message}} en exception
 * typée affichable (toast).
 *
 * Résilience (§17) : les erreurs TRANSITOIRES d'infrastructure sont relancées
 * une fois après 700 ms — hiccup Neon (cold start), passerelle 502/503/504,
 * coupure réseau brève. Sans relance, un simple hiccup affichait « Création
 * refusée » ou « Échec de l'enregistrement » et bloquait la rédaction.
 * Politique :
 *  - erreur réseau / 502 / 503 / 504 → relancée pour TOUTES les méthodes
 *    (la requête n'a pas atteint — ou pas traversé — le handler applicatif) ;
 *  - 500 interne → relancée uniquement pour les méthodes idempotentes
 *    (GET/PUT/DELETE) — jamais pour POST afin d'éviter un doublon.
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

const RETRYABLE_STATUS = new Set([502, 503, 504]);
const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "PUT", "DELETE", "OPTIONS"]);
const RETRY_DELAY_MS = 700;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function apiFetch<T>(
  url: string,
  init?: RequestInit & { json?: unknown }
): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const { json, ...rest } = init ?? {};
  const method = (rest.method ?? "GET").toUpperCase();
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
    const retryable =
      RETRYABLE_STATUS.has(response.status) ||
      (response.status === 500 && IDEMPOTENT_METHODS.has(method));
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
