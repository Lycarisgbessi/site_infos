import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "next-themes";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ConcamVisites } from "@/components/ConcamVisites";
import { fontVariables, fontCaveat } from "@/lib/fonts";
import { getTranslations, resolveLocale, localeDir, localeTag } from "@/lib/i18n";
import { getSettingsValues } from "@/server/services/settings";
import { AudioPlayerProvider } from "@/components/public/audio-player/context";
import { AudioFloatingBar } from "@/components/public/audio-player/floating-bar";
import { PwaRegister } from "@/components/public/pwa/pwa-register";
import { GlobalErrorWatcher } from "@/components/global-error-watcher";
import { InstallBanner } from "@/components/public/pwa/install-banner";
import { MagazineTeaserCorner } from "@/components/public/ad-corner";
import { SidePeekAd } from "@/components/public/side-peek-ad";
import { InterstitialAd } from "@/components/public/interstitial-ad";
import { buildHouseLabels } from "@/components/public/ad-slot";
import { Chatbot } from "@/components/public/chatbot";
import { ProgressBar } from "@/components/public/progress-bar";
import { PageTransition } from "@/components/public/page-transition";
import { getAdCampaigns, getLatestArticles } from "@/lib/public/homepage-data";

/**
 * Layout racine. La langue du produit est le français (§00.2 règle 10).
 * Identité (titre, baseline) pilotée par la table `settings` — règle
 * « aucune donnée en dur » : identity.site_name, identity.baseline,
 * seo.default_title ; replis INFOSPRO si les clés sont absentes.
 */
const FALLBACK_SITE_NAME = "INFOSPRO";
const FALLBACK_DESCRIPTION =
  "Plateforme média numérique INFOSPRO — l'information de Guinée et du monde.";

export async function generateMetadata(): Promise<Metadata> {
  // Résilient : ce code s'exécute aussi au build (prérendu de la 404) —
  // une base indisponible ne doit jamais casser le build ou la page.
  let settings: Record<string, string> = {};
  try {
    settings = await getSettingsValues([
      "identity.site_name",
      "identity.baseline",
      "seo.default_title",
    ]);
  } catch {
    settings = {};
  }
  const siteName = settings["identity.site_name"] || FALLBACK_SITE_NAME;
  const defaultTitle = settings["seo.default_title"] || siteName;
  const description = settings["identity.baseline"] || FALLBACK_DESCRIPTION;

  return {
    title: {
      default: defaultTitle,
      template: `%s · ${siteName}`,
    },
    description,
    applicationName: siteName,
    robots: { index: true, follow: true },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0E0D0C" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { translate } = await getTranslations();
  const locale = await resolveLocale();

  // Campagnes publicitaires + derniers articles (cache-cache magazine) +
  // réglages des présences taquines — best-effort, jamais bloquants.
  const [adCampaigns, latestArticles, houseLabels, adSettings, contactValues] = await Promise.all([
    getAdCampaigns().catch(() => ({}) as Awaited<ReturnType<typeof getAdCampaigns>>),
    getLatestArticles(5).catch(() => []),
    buildHouseLabels(),
    getSettingsValues(["ads.interstitial", "ads.sidebar"]).catch(() => ({}) as Record<string, string>),
    // Coordonnées réelles pour le chatbot (synchro Admin → Paramètres)
    getSettingsValues(["contact.emails", "contact.phones", "contact.address"]).catch(
      () => ({}) as Record<string, string>
    ),
  ]);
  const interstitialEnabled = adSettings["ads.interstitial"] !== "false";
  const sidePeekEnabled = adSettings["ads.sidebar"] !== "false";

  // Résumé des coordonnées → réponses du chatbot (jamais de contact codé en dur)
  const contactHint = ((): string => {
    const parse = (raw: string | undefined): unknown => {
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    };
    const parts: string[] = [];
    const emails = parse(contactValues["contact.emails"]);
    if (Array.isArray(emails)) {
      const first = emails.find((v): v is string => typeof v === "string" && v.includes("@"));
      if (first) parts.push(`✉ ${first}`);
    } else if (typeof emails === "object" && emails !== null) {
      const first = Object.values(emails).find((v): v is string => typeof v === "string" && v.includes("@"));
      if (first) parts.push(`✉ ${first}`);
    } else if (typeof emails === "string" && emails.includes("@")) {
      parts.push(`✉ ${emails}`);
    }
    const phones = parse(contactValues["contact.phones"]);
    if (Array.isArray(phones)) {
      const first = phones.find((v): v is string => typeof v === "string" && v.trim());
      if (first) parts.push(`☎ ${first}`);
    } else if (typeof phones === "string" && phones.trim()) {
      parts.push(`☎ ${phones}`);
    }
    const address = parse(contactValues["contact.address"]);
    if (typeof address === "string" && address.trim()) parts.push(`📍 ${address.trim()}`);
    return parts.join(" · ") || undefined;
  })();

  return (
    <html lang={localeTag(locale)} dir={localeDir(locale)} suppressHydrationWarning>
      <body className={`${fontVariables} ${fontCaveat.variable} antialiased bg-background text-foreground`}>
        <ThemeProvider
          attribute="data-theme"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {/* Barre de progression : navigation + lecture */}
          <ProgressBar />

          {/* Transition de page — fluidité à la navigation */}

          {/* Lecteur audio flottant — état global persistant à travers la navigation */}
          <AudioPlayerProvider>
            <PageTransition>{children}</PageTransition>
            <AudioFloatingBar
              labels={{
                play: translate("public.audio.play"),
                pause: translate("public.audio.pause"),
                close: translate("public.audio.close"),
              }}
            />

            {/* ── Présences taquines (système publicitaire 2026-10) ── */}
            {/* Cache-cache magazine : couvertures des derniers articles */}
            <MagazineTeaserCorner
              articles={latestArticles}
              labels={{ read: translate("public.ad.teaserRead"), close: translate("common.close") }}
            />
            {/* Encart latéral droit AD-06 « Suggestion » */}
            <SidePeekAd
              campaigns={adCampaigns["AD-06"] ?? []}
              houseLabels={houseLabels}
              label={translate("public.ad.suggestion")}
              closeLabel={translate("common.close")}
              enabled={sidePeekEnabled}
            />
            {/* Interstitiel 1×/session (AD-11) */}
            <InterstitialAd
              campaigns={adCampaigns["AD-11"] ?? []}
              houseLabels={houseLabels}
              labels={{
                discover: translate("public.ad.interstitialDiscover"),
                close: translate("common.close"),
              }}
              enabled={interstitialEnabled}
            />
          </AudioPlayerProvider>

          {/* Chatbot — coin inférieur droit (coordonnées réelles des réglages) */}
          <Chatbot contactHint={contactHint} />

          {/* PWA — service worker + bannière d'installation/notifications */}
          <PwaRegister />
          {/* Récupération globale des chunks périmés (hors boundaries React) */}
          <GlobalErrorWatcher />
          <InstallBanner
            labels={{
              installTitle: translate("public.pwa.installTitle"),
              installHint: translate("public.pwa.installHint"),
              notificationsHint: translate("public.pwa.notificationsHint"),
              notificationsOn: translate("public.pwa.notificationsOn"),
              enableNotifications: translate("public.pwa.enableNotifications"),
              install: translate("public.pwa.install"),
              close: translate("public.pwa.close"),
            }}
          />
          <Toaster />
          <ConcamVisites />
        </ThemeProvider>
      </body>
    </html>
  );
}
