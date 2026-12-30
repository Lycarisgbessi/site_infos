import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiOk, apiError } from "@/lib/api/respond";
import { rateLimit } from "@/lib/rate-limit";
import { auditLog } from "@/lib/audit";
import { hashIp } from "@/lib/auth/session";
import { serviceRequestSubmitSchema } from "@/schemas/service-request";
import { transmettreCommandeConcam } from "@/server/services/concam-bridge";

/**
 * POST /api/public/service-requests — guichet « Demander un service » (§24) :
 * un visiteur soumet une commande de service (rédaction, parution, publicité,
 * reportage…) depuis la page Contact. Stockée en base, traitée par la régie
 * dans /admin/commandes. Anti-spam : limite de débit (form, 3/min/IP) +
 * champ honeypot. Réponse : référence lisible pour le suivi.
 */

function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown"
  );
}

const bodySchema = z.object({ website: z.string().max(0).optional().or(z.literal("")) }).passthrough();

export async function POST(request: NextRequest) {
  try {
    const ip = clientIp(request);
    const rl = await rateLimit("form", `service-request:${ip}`);
    if (!rl.allowed) {
      return apiError(429, "rate_limited", "Trop de tentatives. Réessayez dans une minute.", {
        "Retry-After": String(rl.retryAfterSec ?? 60),
      });
    }

    const body = (await request.json().catch(() => null)) as unknown;
    if (typeof body !== "object" || body === null) {
      return apiError(422, "VALIDATION", "Données invalides.");
    }
    // Honeypot : si le champ caché est rempli, c'est un robot → succès factice.
    if (typeof (body as Record<string, unknown>).website === "string" && (body as Record<string, unknown>).website !== "") {
      return apiOk({ ok: true, reference: "CMD-000000" });
    }

    const input = serviceRequestSubmitSchema.parse(body);

    const row = await db.serviceRequest.create({
      data: {
        service_key: input.service_key,
        name: input.name,
        org: input.org || null,
        email: input.email,
        phone: input.phone || null,
        budget: input.budget || null,
        deadline: input.deadline || null,
        message: input.message,
        ip_hash: hashIp(ip),
        user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
      },
    });

    await auditLog({
      userId: null,
      action: "service_request.create",
      resourceType: "service_request",
      resourceId: row.id,
      after: { service: input.service_key, email: input.email },
    });

    const reference = `CMD-${row.id.slice(-6).toUpperCase()}`;

    // Pont CONCAM Gestion : la commande de service part vers l'unité Média-Presse
    // du logiciel de gestion. On ATTEND la transmission (courte) avant de répondre :
    // sur Vercel, une promesse non attendue après le return est gelée avec la fonction.
    await transmettreCommandeConcam({
      service: input.service_key,
      clientNom: input.org ? `${input.name} (${input.org})` : input.name,
      clientEmail: input.email,
      clientTel: input.phone || "",
      montant: Number(String(input.budget ?? "").replace(/[^\d.]/g, "")) || 0,
      details: [`Réf. site : ${reference}`, input.deadline ? `Échéance : ${input.deadline}` : null, input.message]
        .filter(Boolean)
        .join(" · "),
    }).catch(() => {});

    return apiOk({ ok: true, reference });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const first = error.issues[0];
      return apiError(422, "VALIDATION", first?.message ?? "Données invalides.");
    }
    console.error("[api] service-request :", error);
    return apiError(500, "INTERNAL", "Erreur interne du serveur.");
  }
}
