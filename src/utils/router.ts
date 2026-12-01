import type { AppRoute } from '../types/customization';
import { getProductById } from '../data/products';
import type { ProductCategory } from '../types/product';

function isCategory(value: string | null): value is 'all' | ProductCategory {
  return (
    value === 'all' ||
    value === 't-shirts' ||
    value === 'hoodies' ||
    value === 'tote-bags'
  );
}

/**
 * Parses a hash route (e.g. `#/product/classic-crew-tee`, `#/studio/classic-crew-tee?color=slate-navy`)
 * so GitHub Pages static hosting never requires server-side URL rewrites.
 */
export function parseHashRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#/, '');
  const [rawPath = '/', rawQuery = ''] = cleaned.split('?');
  const segments = rawPath.split('/').filter(Boolean);
  const params = new URLSearchParams(rawQuery);

  if (segments[0] === 'product' && segments[1]) {
    const product = getProductById(segments[1]);
    if (product) {
      return { view: 'product', productId: product.id };
    }
  }

  if (segments[0] === 'studio' && segments[1]) {
    const product = getProductById(segments[1]);
    if (product) {
      return {
        view: 'studio',
        productId: product.id,
        colorwayId: params.get('color') ?? undefined,
        projectId: params.get('project') ?? undefined,
      };
    }
  }

  const categoryParam = params.get('category');
  return {
    view: 'gallery',
    category: isCategory(categoryParam) ? categoryParam : 'all',
  };
}

export function buildHashRoute(route: AppRoute): string {
  if (route.view === 'gallery') {
    return route.category === 'all' ? '#/' : `#/?category=${route.category}`;
  }
  if (route.view === 'product') {
    return `#/product/${route.productId}`;
  }
  const params = new URLSearchParams();
  if (route.colorwayId) {
    params.set('color', route.colorwayId);
  }
  if (route.projectId) {
    params.set('project', route.projectId);
  }
  const query = params.toString();
  return query ? `#/studio/${route.productId}?${query}` : `#/studio/${route.productId}`;
}
