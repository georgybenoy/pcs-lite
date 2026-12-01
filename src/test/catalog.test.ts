import { describe, expect, it } from 'vitest';
import {
  PRODUCTS,
  getProductById,
  getProductsByCategory,
  resolveAssetUrl,
} from '../data/products';
import { buildHashRoute, parseHashRoute } from '../utils/router';

describe('Product catalog', () => {
  it('includes sample T-shirts, hoodies, and tote bags', () => {
    expect(PRODUCTS.length).toBe(6);
    expect(getProductsByCategory('t-shirts').length).toBe(2);
    expect(getProductsByCategory('hoodies').length).toBe(2);
    expect(getProductsByCategory('tote-bags').length).toBe(2);
    expect(getProductsByCategory('all').length).toBe(6);
  });

  it('provides valid normalized print areas and colorways for every product', () => {
    for (const product of PRODUCTS) {
      expect(product.colorways.length).toBeGreaterThanOrEqual(4);
      expect(product.printArea.x).toBeGreaterThan(0);
      expect(product.printArea.y).toBeGreaterThan(0);
      expect(product.printArea.x + product.printArea.width).toBeLessThanOrEqual(1);
      expect(product.printArea.y + product.printArea.height).toBeLessThanOrEqual(1);
      expect(getProductById(product.id)).toEqual(product);
    }
  });

  it('resolves static mockup paths relative to Vite BASE_URL', () => {
    expect(resolveAssetUrl('mockups/classic-crew-tee.svg')).toBe(
      '/mockups/classic-crew-tee.svg'
    );
  });
});

describe('Hash router', () => {
  it('defaults to gallery all when hash is empty or unknown', () => {
    expect(parseHashRoute('')).toEqual({ view: 'gallery', category: 'all' });
    expect(parseHashRoute('#/unknown/path')).toEqual({
      view: 'gallery',
      category: 'all',
    });
  });

  it('parses category, product selection, and studio routes without server rewrites', () => {
    expect(parseHashRoute('#/?category=hoodies')).toEqual({
      view: 'gallery',
      category: 'hoodies',
    });
    expect(parseHashRoute('#/product/classic-crew-tee')).toEqual({
      view: 'product',
      productId: 'classic-crew-tee',
    });
    expect(
      parseHashRoute('#/studio/pullover-hoodie?color=midnight&project=proj-1')
    ).toEqual({
      view: 'studio',
      productId: 'pullover-hoodie',
      colorwayId: 'midnight',
      projectId: 'proj-1',
    });
  });

  it('builds round-trip hash URLs', () => {
    const studioHash = buildHashRoute({
      view: 'studio',
      productId: 'organic-canvas-tote',
      colorwayId: 'raw-canvas',
    });
    expect(studioHash).toBe('#/studio/organic-canvas-tote?color=raw-canvas');
    expect(parseHashRoute(studioHash)).toEqual({
      view: 'studio',
      productId: 'organic-canvas-tote',
      colorwayId: 'raw-canvas',
      projectId: undefined,
    });
  });
});
