import { describe, expect, it } from 'vitest';
import { detailAModerer, totalAModerer } from './fileModeration';

describe('file de modération (plan recette 2.17)', () => {
  it('additionne nouvelles annonces et modifications en attente', () => {
    expect(totalAModerer({ en_attente: 3, modifications: 2 })).toBe(5);
    expect(totalAModerer({ en_attente: 3 })).toBe(3);
    expect(totalAModerer(null)).toBe(0);
  });

  it('détaille le total, accordé', () => {
    expect(detailAModerer({ en_attente: 1, modifications: 0 })).toBe('1 nouvelle · 0 modification');
    expect(detailAModerer({ en_attente: 3, modifications: 2 })).toBe('3 nouvelles · 2 modifications');
  });
});
