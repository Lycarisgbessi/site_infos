"use client";

import { useEffect } from "react";
import { isChunkError, recoverChunkError } from "@/lib/client/chunk-recovery";

/**
 * Surveillant global d'erreurs (§17 — résilience client).
 * Les boundaries React couvrent le rendu ; cette surveillance couvre les
 * échecs HORS rendu (préchargement de route, import dynamique pendant une
 * transition, lazy import hors arbre React) : un chunk périmé après
 * redéploiement y déclenche la même récupération — purge des caches du
 * service worker + rechargement unique. Monté dans le layout racine.
 */
export function GlobalErrorWatcher() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      if (event.error && isChunkError(event.error)) recoverChunkError();
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      if (event.reason && isChunkError(event.reason)) recoverChunkError();
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
