import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getEffectivePermissions } from "@/lib/permissions";
import { apiOk, apiError, toErrorResponse, ValidationError } from "@/lib/api/respond";
import { updateServiceRequest } from "@/server/services/service-requests";
import { serviceRequestPatchSchema } from "@/schemas/service-request";

/**
 * PATCH /api/admin/service-requests/[id] — suivi de commande par la régie :
 * changement de statut (en cours / traitée / rejetée) + note interne.
 */

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await getSession();
    if (!session) return apiError(401, "UNAUTHENTICATED", "Session requise.");
    const permissions = await getEffectivePermissions(session.user);
    if (!permissions.has("ads.manage")) return apiError(403, "FORBIDDEN", "Permission requise : ads.manage.");
    const { id } = await params;
    const body = (await request.json().catch(() => null)) as unknown;
    if (typeof body !== "object" || body === null) throw new ValidationError("Corps de requête manquant.");
    const input = serviceRequestPatchSchema.parse(body);
    return apiOk(await updateServiceRequest(session, id, input));
  } catch (error) {
    return toErrorResponse(error);
  }
}
