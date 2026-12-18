import { describe, it, expect } from 'vitest';
import { estCreneauExpire } from './creneauExpire';

const MAINTENANT = new Date('2026-12-09T12:00:00Z').getTime();

describe('estCreneauExpire', () => {
  it('visite en attente du 20 novembre : expirée', () => {
    expect(estCreneauExpire({ statut: 'en_attente', date_souhaitee: '2026-11-20T10:00:00Z' }, MAINTENANT)).toBe(true);
  });

  it('la date contre-proposée prime sur la date souhaitée', () => {
    expect(estCreneauExpire({
      statut: 'contre_proposee', date_souhaitee: '2026-11-20T10:00:00Z', date_contre_proposee: '2026-12-15T10:00:00Z',
    }, MAINTENANT)).toBe(false);
  });

  it('visite confirmée ou à venir : pas expirée', () => {
    expect(estCreneauExpire({ statut: 'confirmee', date_souhaitee: '2026-11-20T10:00:00Z' }, MAINTENANT)).toBe(false);
    expect(estCreneauExpire({ statut: 'en_attente', date_souhaitee: '2026-12-20T10:00:00Z' }, MAINTENANT)).toBe(false);
  });
});
