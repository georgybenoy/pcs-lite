import { useState } from 'react';
import type { Product } from '../types/product';
import { ProductThumbnail } from './ProductThumbnail';

interface ProductCardProps {
  product: Product;
  onSelectProduct: (productId: string) => void;
  onOpenStudio: (productId: string, colorwayId: string) => void;
}

export function ProductCard({
  product,
  onSelectProduct,
  onOpenStudio,
}: ProductCardProps) {
  const [activeColorwayId, setActiveColorwayId] = useState(
    product.colorways[0]?.id ?? ''
  );

  const activeColorway =
    product.colorways.find((c) => c.id === activeColorwayId) ?? product.colorways[0]!;

  return (
    <article className="product-card">
      <button
        type="button"
        className="product-card-media"
        onClick={() => onSelectProduct(product.id)}
        aria-label={`Inspect ${product.name}`}
      >
        <ProductThumbnail product={product} colorway={activeColorway} />
        <span className="product-card-category">{product.categoryLabel}</span>
      </button>

      <div className="product-card-body">
        <div className="product-card-header">
          <h2 className="product-card-title">{product.name}</h2>
          <span className="product-card-sku">{product.sku}</span>
        </div>

        <p className="product-card-meta">
          {product.fabricWeight} · {product.printArea.physicalWidthCm} ×{' '}
          {product.printArea.physicalHeightCm} cm print zone
        </p>

        <div className="swatch-row" role="group" aria-label={`${product.name} colorways`}>
          {product.colorways.map((colorway) => {
            const isSelected = colorway.id === activeColorway.id;
            return (
              <button
                key={colorway.id}
                type="button"
                className={`swatch-dot ${isSelected ? 'is-selected' : ''}`}
                style={{ backgroundColor: colorway.hex }}
                title={colorway.name}
                aria-label={`${colorway.name}${isSelected ? ' (selected)' : ''}`}
                aria-pressed={isSelected}
                onClick={() => setActiveColorwayId(colorway.id)}
              />
            );
          })}
          <span className="swatch-label">{activeColorway.name}</span>
        </div>

        <div className="product-card-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onSelectProduct(product.id)}
          >
            Inspect specs
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onOpenStudio(product.id, activeColorway.id)}
          >
            Customize
          </button>
        </div>
      </div>
    </article>
  );
}
