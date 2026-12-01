import type { Product, ProductCategory } from '../types/product';

export const PRODUCT_CATEGORIES: ReadonlyArray<{
  id: 'all' | ProductCategory;
  label: string;
}> = [
  { id: 'all', label: 'All Products' },
  { id: 't-shirts', label: 'T-Shirts' },
  { id: 'hoodies', label: 'Hoodies' },
  { id: 'tote-bags', label: 'Tote Bags' },
];

export function resolveAssetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = relativePath.startsWith('/') ? relativePath.slice(1) : relativePath;
  return `${normalizedBase}${normalizedPath}`;
}

export const PRODUCTS: readonly Product[] = [
  {
    id: 'classic-crew-tee',
    sku: 'PCS-TEE-01',
    name: 'Classic Crewneck Tee',
    category: 't-shirts',
    categoryLabel: 'T-Shirts',
    description:
      'Tailored everyday jersey blank with a clean ribbed collar and balanced front print zone for crisp chest graphics.',
    fabricWeight: '200 GSM',
    material: '100% Combed Ring-Spun Cotton',
    fit: 'Regular Fit',
    recommendedResolution: '2400 × 3000 px PNG',
    mockupPath: 'mockups/classic-crew-tee.svg',
    printArea: {
      x: 0.34,
      y: 0.25,
      width: 0.32,
      height: 0.36,
      physicalWidthCm: 28,
      physicalHeightCm: 34,
    },
    colorways: [
      { id: 'optic-white', name: 'Optic White', hex: '#F9F9F7' },
      { id: 'stone-gray', name: 'Stone Gray', hex: '#D6D4CE' },
      { id: 'sage-mist', name: 'Sage Mist', hex: '#B9C4BA' },
      { id: 'slate-navy', name: 'Slate Navy', hex: '#2F3B4C', isDark: true },
      { id: 'carbon-black', name: 'Carbon Black', hex: '#232325', isDark: true },
    ],
  },
  {
    id: 'heavyweight-boxy-tee',
    sku: 'PCS-TEE-02',
    name: 'Heavyweight Boxy Tee',
    category: 't-shirts',
    categoryLabel: 'T-Shirts',
    description:
      'Structured drop-shoulder silhouette with a wide torso canvas and thicker mock-rib collar for bold studio prints.',
    fabricWeight: '265 GSM',
    material: '100% Organic Heavy Jersey',
    fit: 'Relaxed Boxy Fit',
    recommendedResolution: '2800 × 3400 px PNG',
    mockupPath: 'mockups/heavyweight-boxy-tee.svg',
    printArea: {
      x: 0.315,
      y: 0.255,
      width: 0.37,
      height: 0.38,
      physicalWidthCm: 32,
      physicalHeightCm: 36,
    },
    colorways: [
      { id: 'ecru', name: 'Natural Ecru', hex: '#EFECE3' },
      { id: 'ash-taupe', name: 'Ash Taupe', hex: '#BEB8AE' },
      { id: 'washed-cobalt', name: 'Washed Cobalt', hex: '#4B6382', isDark: true },
      { id: 'espresso', name: 'Espresso', hex: '#3B302C', isDark: true },
      { id: 'onyx', name: 'Onyx', hex: '#1F1F21', isDark: true },
    ],
  },
  {
    id: 'pullover-hoodie',
    sku: 'PCS-HOD-01',
    name: 'Heavyweight Pullover Hoodie',
    category: 'hoodies',
    categoryLabel: 'Hoodies',
    description:
      'Double-lined two-panel hood with flat woven drawcords and a dedicated upper-chest print window above the kangaroo pocket.',
    fabricWeight: '420 GSM',
    material: '85% Organic Cotton, 15% Recycled Poly',
    fit: 'Structured Standard Fit',
    recommendedResolution: '2400 × 2400 px PNG',
    mockupPath: 'mockups/pullover-hoodie.svg',
    printArea: {
      x: 0.33,
      y: 0.31,
      width: 0.34,
      height: 0.26,
      physicalWidthCm: 28,
      physicalHeightCm: 22,
    },
    colorways: [
      { id: 'heather-oat', name: 'Heather Oat', hex: '#E6E2D8' },
      { id: 'pebble-gray', name: 'Pebble Gray', hex: '#B4B5B0' },
      { id: 'forest-pine', name: 'Forest Pine', hex: '#304238', isDark: true },
      { id: 'midnight', name: 'Midnight', hex: '#262C38', isDark: true },
      { id: 'charcoal', name: 'Charcoal', hex: '#2A2A2D', isDark: true },
    ],
  },
  {
    id: 'zip-fleece-hoodie',
    sku: 'PCS-HOD-02',
    name: 'Zip-Up Fleece Hoodie',
    category: 'hoodies',
    categoryLabel: 'Hoodies',
    description:
      'Full-zip brushed fleece layer with split front pockets and left-chest emblem placement aligned clear of the center placket.',
    fabricWeight: '380 GSM',
    material: '100% Brushed Loopback Cotton',
    fit: 'Tailored Layer Fit',
    recommendedResolution: '1200 × 1200 px PNG',
    mockupPath: 'mockups/zip-fleece-hoodie.svg',
    printArea: {
      x: 0.54,
      y: 0.33,
      width: 0.16,
      height: 0.14,
      physicalWidthCm: 11,
      physicalHeightCm: 11,
    },
    colorways: [
      { id: 'chalk', name: 'Chalk White', hex: '#F3F2EE' },
      { id: 'cool-slate', name: 'Cool Slate', hex: '#9BA4AE' },
      { id: 'burgundy-clay', name: 'Burgundy Clay', hex: '#5C3035', isDark: true },
      { id: 'obsidian', name: 'Obsidian', hex: '#222326', isDark: true },
    ],
  },
  {
    id: 'organic-canvas-tote',
    sku: 'PCS-TOT-01',
    name: 'Organic Canvas Tote',
    category: 'tote-bags',
    categoryLabel: 'Tote Bags',
    description:
      'Vertical 12 oz duck canvas everyday tote with reinforced strap box-stitching and a centered square-friendly print field.',
    fabricWeight: '405 GSM (12 oz)',
    material: '100% Unbleached Organic Canvas',
    fit: '38 × 42 cm Carry',
    recommendedResolution: '2400 × 2400 px PNG',
    mockupPath: 'mockups/organic-canvas-tote.svg',
    printArea: {
      x: 0.30,
      y: 0.44,
      width: 0.40,
      height: 0.32,
      physicalWidthCm: 26,
      physicalHeightCm: 26,
    },
    colorways: [
      { id: 'raw-canvas', name: 'Raw Canvas', hex: '#ECE6D8' },
      { id: 'warm-sand', name: 'Warm Sand', hex: '#D4C5AE' },
      { id: 'olive-drab', name: 'Olive Drab', hex: '#5D6350', isDark: true },
      { id: 'ink-black', name: 'Ink Black', hex: '#232325', isDark: true },
    ],
  },
  {
    id: 'studio-gusset-tote',
    sku: 'PCS-TOT-02',
    name: 'Studio Gusseted Tote',
    category: 'tote-bags',
    categoryLabel: 'Tote Bags',
    description:
      'Wide architectural carryall with boxed bottom gusset, double-stitched handles, and expansive landscape graphic placement.',
    fabricWeight: '475 GSM (14 oz)',
    material: '100% Heavy Cotton Duck',
    fit: '46 × 36 × 14 cm',
    recommendedResolution: '3000 × 2200 px PNG',
    mockupPath: 'mockups/studio-gusset-tote.svg',
    printArea: {
      x: 0.27,
      y: 0.46,
      width: 0.46,
      height: 0.29,
      physicalWidthCm: 32,
      physicalHeightCm: 22,
    },
    colorways: [
      { id: 'bone', name: 'Bone White', hex: '#F4F1EA' },
      { id: 'stone-blue', name: 'Stone Blue', hex: '#7A8C9E', isDark: true },
      { id: 'espresso-canvas', name: 'Espresso Canvas', hex: '#433832', isDark: true },
      { id: 'pitch', name: 'Pitch Black', hex: '#1F1F22', isDark: true },
    ],
  },
];

export function getProductById(productId: string): Product | undefined {
  return PRODUCTS.find((product) => product.id === productId);
}

export function getProductsByCategory(
  category: 'all' | ProductCategory
): readonly Product[] {
  if (category === 'all') {
    return PRODUCTS;
  }
  return PRODUCTS.filter((product) => product.category === category);
}
