'use client';

import { useEffect } from 'react';

/**
 * Balise de visite SITE INFOS → CONCAM Gestion.
 * Montée dans le layout racine : compte chaque visite réelle du site.
 */
export const ConcamVisites: React.FC = () => {
  useEffect(() => {
    let visitId = sessionStorage.getItem('concam-visit-id');
    if (!visitId) {
      visitId = `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem('concam-visit-id', visitId);
    }
    fetch('/api/concam-bridge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'visite', visitId }),
    }).catch(() => undefined);
  }, []);
  return null;
};
