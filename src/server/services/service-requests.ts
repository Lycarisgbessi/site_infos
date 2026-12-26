import { z } from "zod";
import { db } from "@/lib/db";
import { auditLog } from "@/lib/audit";
import { ValidationError } from "@/lib/api/respond";
import { serviceRequestPatchSchema } from "@/schemas/service-request";
import type { AuthenticatedSession } from "@/lib/auth/types";

/**
 * Traitement des commandes de services (§24) — lecture et suivi par la
 * régie (ads.read / ads.manage). Le statut évolue : nouvelle → en cours →
 * traitée / rejetée. Chaque changement de statut est audité.
 */

const STATUSES = ["new", "in_progress", "done", "rejected"] as const;
type Status = (typeof STATUSES)[number];

export async function listServiceRequests(query: { status?: string; page?: number }) {
  const perPage = 25;
  const safePage = Math.max(1, Math.min(query.page ?? 1, 1000));
  const where = query.status && (STATUSES as readonly string[]).includes(query.status)
    ? { status: query.status }
    : {};
  const [total, rows] = await Promise.all([
    db.serviceRequest.count({ where }),
    db.serviceRequest.findMany({
      where,
      orderBy: { created_at: "desc" },
      skip: (safePage - 1) * perPage,
      take: perPage,
    }),
  ]);
  return {
    items: rows.map((r) => ({
      id: r.id,
      service_key: r.service_key,
      name: r.name,
      org: r.org,
      email: r.email,
      phone: r.phone,
      budget: r.budget,
      deadline: r.deadline,
      message: r.message,
      status: r.status,
      admin_note: r.admin_note,
      reference: `CMD-${r.id.slice(-6).toUpperCase()}`,
      created_at: r.created_at.toISOString(),
    })),
    meta: { total, page: safePage, per_page: perPage, pages: Math.max(1, Math.ceil(total / perPage)) },
  };
}

export async function updateServiceRequest(
  session: AuthenticatedSession,
  id: string,
  input: z.infer<typeof serviceRequestPatchSchema>
) {
  const row = await db.serviceRequest.findUnique({ where: { id } });
  if (!row) throw new ValidationError("Commande introuvable.");

  await db.serviceRequest.update({
    where: { id },
    data: {
      status: input.status,
      admin_note: input.admin_note !== undefined ? input.admin_note : row.admin_note,
      handled_by: session.user.id,
    },
  });

  await auditLog({
    userId: session.user.id,
    action: "service_request.status",
    resourceType: "service_request",
    resourceId: id,
    before: { status: row.status },
    after: { status: input.status },
  });

  return { ok: true, status: input.status };
}
