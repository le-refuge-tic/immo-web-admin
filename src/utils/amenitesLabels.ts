/**
 * Libellés des équipements d'une annonce, pour les valeurs envoyées par les
 * formulaires admin, commercial et propriétaire. Les anciennes clés
 * (`cour`, `electricite_label`…) restent lues pour les biens plus anciens.
 */
type Amenites = Record<string, unknown>;

const texte = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

const ELECTRICITE: Record<string, string> = {
  non: 'Aucune',
  sbee: 'SBEE (compteur commun)',
  decompteur: 'Décompteur (séparé)',
  compteur_electrique: 'Compteur électrique',
  panneaux_solaires: 'Panneaux solaires',
  groupe_electrogene: 'Groupe électrogène',
};

const EAU: Record<string, string> = {
  non: 'Aucune',
  soneb: 'SONEB',
  decompteur_soneb: 'Décompteur SONEB',
  forage: 'Forage',
  puits: 'Puits',
};

const CUISINE: Record<string, string> = {
  separee_douche: 'Cuisine séparée de la douche',
  americaine: 'Cuisine américaine',
  interne: 'Cuisine interne',
  externe: 'Cuisine externe',
};

const COUR: Record<string, string> = {
  commune: 'Cour commune',
  entree_personnelle: 'Entrée personnelle',
};

const libelleListe = (
  valeur: unknown,
  table: Record<string, string>,
  precision: unknown,
  ancien: unknown,
): string | null => {
  const v = texte(valeur);
  if (!v) return texte(ancien) || null;
  if (v === 'autre') return texte(precision) || 'Autre';
  return table[v] ?? v;
};

export const libelleElectricite = (a: Amenites): string | null => {
  const base = libelleListe(a.electricite, ELECTRICITE, a.electricite_autre, a.electricite_label);
  const kwh = Number(a.prix_kwh);
  return base && kwh > 0 ? `${base} — ${kwh.toLocaleString('fr-FR')} FCFA/kWh` : base;
};

export const libelleEau = (a: Amenites): string | null => {
  const base = libelleListe(a.eau, EAU, a.eau_autre, a.eau_label);
  const m3 = Number(a.prix_m3);
  return base && m3 > 0 ? `${base} — ${m3.toLocaleString('fr-FR')} FCFA/m³` : base;
};

export const libelleCuisine = (a: Amenites): string | null =>
  libelleListe(a.type_cuisine, CUISINE, a.cuisine_autre_detail, a.cuisine_label);

/** `type_cour` (formulaires actuels) prime sur l'ancien booléen `cour`. */
export const libelleCour = (a: Amenites): string | null => {
  const type = texte(a.type_cour);
  if (type) {
    const base = COUR[type] ?? type;
    const voisins = Number(a.nb_voisins);
    return type === 'commune' && voisins > 0 ? `${base} — ${voisins} voisin${voisins > 1 ? 's' : ''}` : base;
  }
  if (a.cour == null) return null;
  return a.cour ? 'Oui' : 'Non';
};

/** `echeance_mois` est le jour du mois où le loyer est dû (5 par défaut). */
export const libelleEcheance = (a: Amenites): string | null => {
  const jour = Number(a.echeance_mois);
  if (!Number.isInteger(jour) || jour < 1 || jour > 31) return null;
  return jour === 1 ? 'Le 1er du mois' : `Le ${jour} du mois`;
};
