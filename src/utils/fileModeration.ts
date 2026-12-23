/**
 * Plan recette 2.17 — la file de modération compte les nouvelles annonces ET les
 * modifications de biens publiés en attente (GET /admin/moderation/stats).
 * Même chiffre pour le badge, le tableau de bord et la page Modération.
 */
export interface StatsModeration {
  en_attente: number;
  modifications?: number;
}

export function totalAModerer(s: StatsModeration | null | undefined): number {
  if (!s) return 0;
  return (Number(s.en_attente) || 0) + (Number(s.modifications) || 0);
}

/** « 3 nouvelles · 2 modifications », pour préciser le total. */
export function detailAModerer(s: StatsModeration | null | undefined): string {
  const nouvelles = Number(s?.en_attente) || 0;
  const modifications = Number(s?.modifications) || 0;
  const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  return `${pluriel(nouvelles, 'nouvelle')} · ${pluriel(modifications, 'modification')}`;
}
