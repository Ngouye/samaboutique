// Photos d'un produit : la principale d'abord, puis les autres vues (dos, côtés, détails), sans doublon.
import { describe, it, expect } from 'vitest';
import { productPhotos } from '../../src/utils/productLook';

describe('productPhotos', () => {
  it('met la photo principale en premier, puis les autres vues dans l’ordre', () => {
    const p = { image_url: 'devant.webp', images: ['dos.webp', 'cote.webp', 'detail.webp'] };
    expect(productPhotos(p)).toEqual(['devant.webp', 'dos.webp', 'cote.webp', 'detail.webp']);
  });

  it('retire les doublons et les valeurs vides', () => {
    const p = { image_url: 'devant.webp', images: ['devant.webp', '', null, 'dos.webp', 'dos.webp'] };
    expect(productPhotos(p)).toEqual(['devant.webp', 'dos.webp']);
  });

  it('garde les photos de l’ancien format (dans les variantes)', () => {
    const p = { image_url: 'devant.webp', images: null, variants: { sizes: ['M'], images: ['dos.webp'] } };
    expect(productPhotos(p)).toEqual(['devant.webp', 'dos.webp']);
  });

  it('produit sans photo, ou variantes au format liste : aucune photo inventée', () => {
    expect(productPhotos({ image_url: null, images: [] })).toEqual([]);
    expect(productPhotos({ image_url: 'a.webp', variants: ['Taille: M'] })).toEqual(['a.webp']);
    expect(productPhotos(null)).toEqual([]);
  });
});
