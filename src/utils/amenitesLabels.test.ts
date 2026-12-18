import { describe, it, expect } from 'vitest';
import { libelleCour, libelleCuisine, libelleEau, libelleEcheance, libelleElectricite } from './amenitesLabels';

describe('libellés des équipements', () => {
  it('cour commune enregistrée par le formulaire (type_cour), pas « Non »', () => {
    expect(libelleCour({ type_cour: 'commune', nb_voisins: 3 })).toBe('Cour commune — 3 voisins');
    expect(libelleCour({ type_cour: 'entree_personnelle' })).toBe('Entrée personnelle');
  });

  it("ancien booléen cour lu si type_cour est absent", () => {
    expect(libelleCour({ cour: false })).toBe('Non');
    expect(libelleCour({})).toBeNull();
  });

  it("échéance : jour du mois, pas un nombre de mois", () => {
    expect(libelleEcheance({ echeance_mois: 10 })).toBe('Le 10 du mois');
    expect(libelleEcheance({ echeance_mois: 1 })).toBe('Le 1er du mois');
    expect(libelleEcheance({ echeance_mois: 0 })).toBeNull();
  });

  it('électricité et eau lues depuis les valeurs des formulaires', () => {
    expect(libelleElectricite({ electricite: 'compteur_electrique' })).toBe('Compteur électrique');
    expect(libelleElectricite({ electricite: 'decompteur', prix_kwh: 125 })).toBe('Décompteur (séparé) — 125 FCFA/kWh');
    expect(libelleEau({ eau: 'soneb' })).toBe('SONEB');
    expect(libelleEau({ eau: 'autre', eau_autre: 'Citerne' })).toBe('Citerne');
  });

  it('ancien libellé conservé pour les biens plus anciens', () => {
    expect(libelleElectricite({ electricite_label: 'SBEE' })).toBe('SBEE');
    expect(libelleCuisine({ type_cuisine: 'americaine' })).toBe('Cuisine américaine');
  });
});
