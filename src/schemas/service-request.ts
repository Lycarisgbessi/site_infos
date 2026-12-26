import { z } from "zod";

/**
 * Commandes de services (§24 — guichet « Demander un service ») : schémas
 * de la demande publique (visiteur) et de la mise à jour régie (statut).
 */

export const SERVICE_KEYS = [
  "article_redaction",
  "article_sponsorise",
  "parution_magazine",
  "pub_banniere",
  "reportage",
  "interview",
  "couverture_event",
  "podcast",
  "video",
  "autre",
] as const;

export type ServiceKey = (typeof SERVICE_KEYS)[number];

export const SERVICE_REQUEST_STATUSES = ["new", "in_progress", "done", "rejected"] as const;

/** Demande publique — soumise par un visiteur anonyme (page Contact). */
export const serviceRequestSubmitSchema = z.object({
  service_key: z.enum(SERVICE_KEYS),
  name: z.string().trim().min(2, "Nom trop court.").max(120),
  org: z.string().trim().max(200).optional().or(z.literal("")),
  email: z.string().trim().email("E-mail invalide.").max(200),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  budget: z.string().trim().max(120).optional().or(z.literal("")),
  deadline: z.string().trim().max(120).optional().or(z.literal("")),
  message: z.string().trim().min(20, "Décrivez votre besoin (20 caractères minimum).").max(4000),
  // Piège anti-spam : champ caché qui doit rester vide (robots le remplissent).
  website: z.string().max(0).optional().or(z.literal("")),
});

export type ServiceRequestSubmit = z.infer<typeof serviceRequestSubmitSchema>;

/** Mise à jour régie — statut + note interne. */
export const serviceRequestPatchSchema = z.object({
  status: z.enum(SERVICE_REQUEST_STATUSES),
  admin_note: z.string().max(2000).nullable().optional(),
});
