import { useState } from 'react';
import type { Product } from '../types/product';
import { ProductThumbnail } from './ProductThumbnail';

interface ProductSelectionScreenProps {
  product: Product;
  onBackToGallery: () => void;
  onEnterStudio: (productId: string, colorwayId: string) => void;
}

export function ProductSelectionScreen({
  product,
  onBackToGallery,
  onEnterStudio,
}: ProductSelectionScreenProps) {
  const [selectedColorwayId, setSelectedColorwayId] = useState(
    product.colorways[0]?.id ?? ''
  );
  const [showPrintArea, setShowPrintArea] = useState(true);

  const selectedColorway =
    product.colorways.find((c) => c.id === selectedColorwayId) ??
    product.colorways[0]!;

  return (
    <main id="main-content" className="page-container">
      <div className="breadcrumb-bar">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onBackToGallery}
        >
          ← Back to Product Gallery
        </button>
      </div>

      <section className="selection-layout">
        <div className="selection-preview-panel">
          <div className="selection-canvas-frame">
            <ProductThumbnail
              product={product}
              colorway={selectedColorway}
              width={640}
              height={768}
              showPrintArea={showPrintArea}
            />
          </div>
          <div className="selection-preview-footer">
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={showPrintArea}
                onChange={(e) => setShowPrintArea(e.target.checked)}
              />
              <span>Show printable boundary guide</span>
            </label>
            <span className="mono-caption">Static mockup · {product.sku}</span>
          </div>
        </div>

        <div className="selection-details-panel">
          <span className="selection-category">{product.categoryLabel}</span>
          <h1 className="selection-title">{product.name}</h1>
          <p className="selection-description">{product.description}</p>

          <div className="selection-block">
            <div className="selection-block-header">
              <span className="field-label">Colorway</span>
              <span className="field-value">{selectedColorway.name}</span>
            </div>
            <div className="swatch-row swatch-row-lg" role="group" aria-label="Select colorway">
              {product.colorways.map((colorway) => {
                const isSelected = colorway.id === selectedColorway.id;
                return (
                  <button
                    key={colorway.id}
                    type="button"
                    className={`swatch-dot swatch-dot-lg ${isSelected ? 'is-selected' : ''}`}
                    style={{ backgroundColor: colorway.hex }}
                    aria-label={colorway.name}
                    aria-pressed={isSelected}
                    title={colorway.name}
                    onClick={() => setSelectedColorwayId(colorway.id)}
                  />
                );
              })}
            </div>
          </div>

          <dl className="spec-list">
            <div className="spec-row">
              <dt>Fabric weight</dt>
              <dd>{product.fabricWeight}</dd>
            </div>
            <div className="spec-row">
              <dt>Material</dt>
              <dd>{product.material}</dd>
            </div>
            <div className="spec-row">
              <dt>Silhouette / Dimensions</dt>
              <dd>{product.fit}</dd>
            </div>
            <div className="spec-row">
              <dt>Printable area</dt>
              <dd className="mono-value">
                {product.printArea.physicalWidthCm} × {product.printArea.physicalHeightCm} cm
              </dd>
            </div>
            <div className="spec-row">
              <dt>Recommended artwork</dt>
              <dd className="mono-value">{product.recommendedResolution}</dd>
            </div>
          </dl>

          <div className="selection-cta-group">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={() => onEnterStudio(product.id, selectedColorway.id)}
            >
              Open Customization Workspace
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-lg"
              onClick={onBackToGallery}
            >
              Choose another product
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
