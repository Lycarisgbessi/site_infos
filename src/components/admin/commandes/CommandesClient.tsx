"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { apiFetch, errorMessage } from "@/lib/api/client";
import { useToast } from "@/hooks/use-toast";
import { CheckCheck, Clock, X } from "lucide-react";

/**
 * Suivi des commandes de services (§24) — liste filtrable par statut,
 * changement de statut + note interne (régie). Référence lisible
 * CMD-XXXXXX pour les échanges avec le client.
 */

interface ServiceRequestRow {
  id: string;
  service_key: string;
  name: string;
  org: string | null;
  email: string;
  phone: string | null;
  budget: string | null;
  deadline: string | null;
  message: string;
  status: string;
  admin_note: string | null;
  reference: string;
  created_at: string;
}

const SERVICE_LABELS: Record<string, string> = {
  article_redaction: "Rédaction d'article(s)",
  article_sponsorise: "Article sponsorisé / communiqué",
  parution_magazine: "Parution magazine / presse",
  pub_banniere: "Publicité — bannière",
  reportage: "Reportage / enquête",
  interview: "Interview / portrait",
  couverture_event: "Couverture d'événement",
  podcast: "Podcast / audio",
  video: "Vidéo",
  autre: "Autre",
};

const STATUS_LABELS: Record<string, string> = {
  new: "Nouvelle",
  in_progress: "En cours",
  done: "Traitée",
  rejected: "Rejetée",
};

const STATUS_STYLES: Record<string, string> = {
  new: "bg-brand-red text-white",
  in_progress: "bg-amber-500 text-white",
  done: "bg-emerald-600 text-white",
  rejected: "bg-ink text-paper",
};

const FILTERS = [
  { key: "", label: "Toutes" },
  { key: "new", label: "Nouvelles" },
  { key: "in_progress", label: "En cours" },
  { key: "done", label: "Traitées" },
  { key: "rejected", label: "Rejetées" },
];

export function CommandesClient({ canManage }: { canManage: boolean }) {
  const { toast } = useToast();
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<ServiceRequestRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const load = useCallback(
    async (filter = status) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (filter) params.set("status", filter);
        const { data, meta } = await apiFetch<ServiceRequestRow[]>(`/api/admin/service-requests?${params}`);
        setRows(data);
        setTotal(Number(meta?.total ?? 0));
      } catch (error) {
        toast({ title: "Chargement impossible", description: errorMessage(error), variant: "destructive" });
      } finally {
        setLoading(false);
      }
    },
    [status, toast]
  );

  useEffect(() => {
    const id = window.setTimeout(() => void load(status), 0);
    return () => window.clearTimeout(id);
  }, [load, status]);

  const patch = async (id: string, nextStatus: string, admin_note?: string) => {
    if (!canManage) return;
    try {
      await apiFetch(`/api/admin/service-requests/${id}`, {
        method: "PATCH",
        json: { status: nextStatus, ...(admin_note !== undefined ? { admin_note } : {}) },
      });
      toast({ title: `Commande ${STATUS_LABELS[nextStatus]?.toLowerCase() ?? nextStatus}` });
      void load(status);
    } catch (error) {
      toast({ title: "Mise à jour refusée", description: errorMessage(error), variant: "destructive" });
    }
  };

  const totalNew = useMemo(() => rows.filter((r) => r.status === "new").length, [rows]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 lg:px-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-2xl font-bold">Commandes de services</h1>
        <Badge variant="outline">{total} commande(s)</Badge>
        <div className="ml-auto flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Button
              key={f.key}
              size="sm"
              variant={status === f.key ? "default" : "outline"}
              onClick={() => setStatus(f.key)}
            >
              {f.label}
            </Button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-sm text-ink-faint">
        Demandes des visiteurs (page Contact) — contactez le client par e-mail ou téléphone en citant la référence, puis mettez à jour le statut.
        {totalNew > 0 && status === "" ? ` · ${totalNew} nouvelle(s) dans cette page` : ""}
      </p>

      {loading ? (
        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-sm bg-paper-alt" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-10 text-center text-sm text-ink-faint">Aucune commande pour ce filtre.</p>
      ) : (
        <div className="mt-5 space-y-3">
          {rows.map((r) => (
            <div key={r.id} className="border border-rule bg-paper p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-brand-red">{r.reference}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide ${STATUS_STYLES[r.status] ?? ""}`}>
                  {STATUS_LABELS[r.status] ?? r.status}
                </span>
                <span className="text-xs text-ink-faint">
                  {new Date(r.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
                </span>
                <span className="ml-auto text-xs font-semibold text-ink-soft">{SERVICE_LABELS[r.service_key] ?? r.service_key}</span>
              </div>

              <p className="mt-2 font-serif text-lg font-bold">{r.name}{r.org ? ` — ${r.org}` : ""}</p>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-ink-soft">
                <a href={`mailto:${r.email}`} className="underline underline-offset-2 hover:text-brand-red">{r.email}</a>
                {r.phone && <a href={`tel:${r.phone.replace(/\s+/g, "")}`} className="hover:text-brand-red">☎ {r.phone}</a>}
                {r.budget && <span>💰 {r.budget}</span>}
                {r.deadline && <span>⏱ {r.deadline}</span>}
              </div>

              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink">{r.message}</p>
              {r.admin_note && (
                <p className="mt-2 border-s-2 border-amber-500 bg-paper-alt px-3 py-1.5 text-xs text-ink-soft">
                  Note interne : {r.admin_note}
                </p>
              )}

              {canManage && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-rule pt-3">
                  <Button size="sm" variant="outline" onClick={() => { setOpenId(openId === r.id ? null : r.id); setNoteDraft(r.admin_note ?? ""); }}>
                    <Clock className="mr-1 size-4" aria-hidden /> {r.status === "in_progress" ? "En cours ✓" : "Prendre en charge"}
                  </Button>
                  <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => void patch(r.id, "done")}>
                    <CheckCheck className="mr-1 size-4" aria-hidden /> Marquer traitée
                  </Button>
                  <Button size="sm" variant="ghost" className="text-ink-soft" onClick={() => void patch(r.id, "rejected")}>
                    <X className="mr-1 size-4" aria-hidden /> Rejeter
                  </Button>
                  {openId === r.id && (
                    <div className="flex w-full items-center gap-2 pt-2">
                      <input
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Note interne (contact pris le 12/12, devis envoyé…)"
                        className="w-full rounded-sm border border-rule bg-paper px-3 py-1.5 text-sm outline-none focus:border-brand-red"
                      />
                      <Button size="sm" onClick={() => void patch(r.id, "in_progress", noteDraft)}>Enregistrer</Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
