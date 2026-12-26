"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, errorMessage } from "@/lib/api/client";

/**
 * Guichet « Demander un service » (§24) — formulaire public de commande :
 * le visiteur choisit un service précis d'INFOSPRO (rédaction, parution,
 * publicité bannière, reportage…), décrit son besoin, et la commande
 * arrive dans /admin/commandes pour traitement par la régie.
 */

const SERVICES = [
  { key: "article_redaction", label: "Rédaction d'article(s)", hint: "La rédaction écrit et publie votre article (annonce, bilan, portrait…)." },
  { key: "article_sponsorise", label: "Article sponsorisé / communiqué", hint: "Publication de votre communiqué, clairement identifiée comme sponsorisée." },
  { key: "parution_magazine", label: "Parution magazine / presse", hint: "Encart éditorial ou publicitaire dans notre magazine." },
  { key: "pub_banniere", label: "Publicité — bannière sur le site", hint: "Bannières en en-tête, colonne latérale ou au fil des articles." },
  { key: "reportage", label: "Reportage / enquête terrain", hint: "Un journaliste couvre votre sujet sur le terrain." },
  { key: "interview", label: "Interview / portrait", hint: "Entretien filmé ou écrit avec votre porte-parole." },
  { key: "couverture_event", label: "Couverture d'événement", hint: "Reportage photo/vidéo de votre conférence, salon, cérémonie." },
  { key: "podcast", label: "Podcast / émission audio", hint: "Présence dans nos émissions audio (chronique, interview…)." },
  { key: "video", label: "Vidéo / reportage vidéo", hint: "Production et diffusion d'une vidéo sur nos plateformes." },
  { key: "autre", label: "Autre besoin", hint: "Décrivez votre besoin : nous vous répondons sous 48 h ouvrées." },
] as const;

const HINTS: Record<string, string> = Object.fromEntries(SERVICES.map((s) => [s.key, s.hint]));

export function ServiceRequestForm() {
  const [serviceKey, setServiceKey] = useState("");
  const [name, setName] = useState("");
  const [org, setOrg] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [budget, setBudget] = useState("");
  const [deadline, setDeadline] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot anti-spam (caché)
  const [sending, setSending] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = serviceKey && name.trim().length >= 2 && email.includes("@") && message.trim().length >= 20 && !sending;

  const submit = async () => {
    setSending(true);
    setError(null);
    try {
      const { data } = await apiFetch<{ ok: boolean; reference: string }>("/api/public/service-requests", {
        method: "POST",
        json: {
          service_key: serviceKey,
          name: name.trim(),
          org: org.trim(),
          email: email.trim(),
          phone: phone.trim(),
          budget: budget.trim(),
          deadline: deadline.trim(),
          message: message.trim(),
          website,
        },
      });
      setReference(data.reference);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  if (reference) {
    return (
      <div className="border border-emerald-600/40 bg-emerald-600/5 p-6 text-center">
        <p className="font-serif text-2xl font-bold text-emerald-700">Commande enregistrée ✓</p>
        <p className="mt-2 text-sm text-ink-soft">
          Merci {name.split(" ")[0]} — votre demande est entre les mains de notre régie.
        </p>
        <p className="mt-3 text-sm">
          Référence de suivi : <span className="font-mono font-bold text-brand-red">{reference}</span>
        </p>
        <p className="mt-1 text-xs text-ink-faint">
          Conservez cette référence — mentionnez-la dans vos échanges avec nous. Réponse sous 48 h ouvrées.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => {
            setReference(null);
            setServiceKey("");
            setName("");
            setOrg("");
            setEmail("");
            setPhone("");
            setBudget("");
            setDeadline("");
            setMessage("");
          }}
        >
          Passer une autre commande
        </Button>
      </div>
    );
  }

  return (
    <div className="border border-rule bg-paper-alt p-5 md:p-6">
      <div className="space-y-3">
        <div>
          <Label htmlFor="sr-service">Service souhaité *</Label>
          <Select value={serviceKey} onValueChange={setServiceKey}>
            <SelectTrigger id="sr-service" aria-label="Service souhaité" className="mt-1">
              <SelectValue placeholder="Choisir un service…" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {SERVICES.map((s) => (
                <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {serviceKey && <p className="mt-1 text-xs text-ink-soft">{HINTS[serviceKey]}</p>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="sr-name">Nom complet *</Label>
            <Input id="sr-name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1" placeholder="Ex. : Mamadou Camara" autoComplete="name" />
          </div>
          <div>
            <Label htmlFor="sr-org">Organisation / entreprise</Label>
            <Input id="sr-org" value={org} onChange={(e) => setOrg(e.target.value)} className="mt-1" placeholder="Ex. : ABC Guinée SARL" autoComplete="organization" />
          </div>
          <div>
            <Label htmlFor="sr-email">E-mail *</Label>
            <Input id="sr-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1" placeholder="vous@exemple.com" autoComplete="email" />
          </div>
          <div>
            <Label htmlFor="sr-phone">Téléphone / WhatsApp</Label>
            <Input id="sr-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1" placeholder="+224 6…" autoComplete="tel" />
          </div>
          <div>
            <Label htmlFor="sr-budget">Budget indicatif <span className="text-ink-faint">(optionnel)</span></Label>
            <Input id="sr-budget" value={budget} onChange={(e) => setBudget(e.target.value)} className="mt-1" placeholder="Ex. : 5 000 – 10 000 GNF / à discuter" />
          </div>
          <div>
            <Label htmlFor="sr-deadline">Échéance souhaitée <span className="text-ink-faint">(optionnel)</span></Label>
            <Input id="sr-deadline" value={deadline} onChange={(e) => setDeadline(e.target.value)} className="mt-1" placeholder="Ex. : avant le 15 du mois" />
          </div>
        </div>

        <div>
          <Label htmlFor="sr-message">Décrivez précisément votre besoin *</Label>
          <Textarea
            id="sr-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="mt-1"
            rows={5}
            placeholder="Ex. : je souhaite la rédaction et la publication d'un article de présentation de mon entreprise avant le 20, avec photo de couverture…"
          />
          <p className="mt-1 text-xs text-ink-faint">{message.trim().length}/20 caractères minimum</p>
        </div>

        {/* Honeypot anti-spam — invisible pour les humains */}
        <div className="hidden" aria-hidden="true">
          <Label htmlFor="sr-website">Site web</Label>
          <Input id="sr-website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" />
        </div>

        {error && <p className="text-sm font-semibold text-brand-red">{error}</p>}

        <Button className="w-full bg-brand-red text-white hover:bg-red-deep" disabled={!canSubmit} onClick={() => void submit()}>
          {sending ? "Envoi en cours…" : "Envoyer ma commande"}
        </Button>
        <p className="text-center text-xs text-ink-faint">
          Réponse sous 48 h ouvrées · vos coordonnées ne servent qu&apos;au traitement de votre demande ·{" "}
          <Link href="/pages/contact" className="underline underline-offset-2 hover:text-brand-red">
            autres moyens de nous joindre
          </Link>
        </p>
      </div>
    </div>
  );
}
