/**
 * « Créneau expiré » (même règle que le site utilisateur) : visite non confirmée
 * (en attente ou contre-proposée) dont la date retenue est passée. Le statut
 * serveur ne change pas, mais le serveur refuse de la confirmer.
 */
type VisiteExpirable = {
  statut: string;
  date_souhaitee?: string | null;
  date_contre_proposee?: string | null;
};

const STATUTS_NON_CONFIRMES = ['en_attente', 'contre_proposee'];

export function estCreneauExpire(v: VisiteExpirable, maintenant: number = Date.now()): boolean {
  if (!STATUTS_NON_CONFIRMES.includes(v.statut)) return false;
  const brut = v.date_contre_proposee || v.date_souhaitee;
  return !!brut && new Date(brut).getTime() < maintenant;
}
