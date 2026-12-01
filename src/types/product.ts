export type ProductCategory = 't-shirts' | 'hoodies' | 'tote-bags';

export interface ProductColorway {
  id: string;
  name: string;
  hex: string;
  isDark?: boolean;
}

export interface PrintArea {
  /** Normalized coordinates (0..1) relative to the mockup canvas dimensions */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Physical print area dimensions in centimeters */
  physicalWidthCm: number;
  physicalHeightCm: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  categoryLabel: string;
  description: string;
  fabricWeight: string;
  material: string;
  fit: string;
  recommendedResolution: string;
  mockupPath: string;
  printArea: PrintArea;
  colorways: ProductColorway[];
}
