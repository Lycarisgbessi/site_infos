import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getEffectivePermissions } from "@/lib/permissions";
import { CommandesClient } from "@/components/admin/commandes/CommandesClient";

/**
 * Commandes de services (/admin/commandes, §24) — guichet « Demander un
 * service » : liste des demandes des visiteurs, suivi de statut par la
 * régie. Accès : régie publicitaire + administrateurs (ads.read).
 */

export const dynamic = "force-dynamic";

export default async function AdminCommandesPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/admin/commandes");

  const permissions = await getEffectivePermissions(session.user);
  if (!permissions.has("ads.read")) redirect("/admin");

  return <CommandesClient canManage={permissions.has("ads.manage")} />;
}
