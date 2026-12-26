import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getEffectivePermissions } from "@/lib/permissions";
import { apiOk, apiError, toErrorResponse } from "@/lib/api/respond";
import { listServiceRequests } from "@/server/services/service-requests";

/**
 * GET /api/admin/service-requests — liste des commandes de services
 * (filtre statut optionnel ?status=new|in_progress|done|rejected).
 * Accessible à la régie (ads.read) et aux administrateurs.
 */

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return apiError(401, "UNAUTHENTICATED", "Session requise.");
    const permissions = await getEffectivePermissions(session.user);
    if (!permissions.has("ads.read")) return apiError(403, "FORBIDDEN", "Permission requise : ads.read.");
    const status = new URL(request.url).searchParams.get("status") ?? undefined;
    const page = Number(new URL(request.url).searchParams.get("page") ?? "1") || 1;
    return apiOk(await listServiceRequests({ status, page }));
  } catch (error) {
    return toErrorResponse(error);
  }
}
