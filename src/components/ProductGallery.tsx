import {
  PRODUCT_CATEGORIES,
  PRODUCTS,
  getProductById,
  getProductsByCategory,
} from '../data/products';
import type { SavedProject } from '../types/customization';
import type { ProductCategory } from '../types/product';
import { ProductCard } from './ProductCard';

interface ProductGalleryProps {
  activeCategory: 'all' | ProductCategory;
  savedProjects: SavedProject[];
  onSelectCategory: (category: 'all' | ProductCategory) => void;
  onSelectProduct: (productId: string) => void;
  onOpenStudio: (productId: string, colorwayId?: string, projectId?: string) => void;
  onDeleteProject: (projectId: string) => void;
}

function formatUpdatedDate(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return 'Unknown date';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return 'Saved locally';
  }
}

export function ProductGallery({
  activeCategory,
  savedProjects,
  onSelectCategory,
  onSelectProduct,
  onOpenStudio,
  onDeleteProject,
}: ProductGalleryProps) {
  const filteredProducts = getProductsByCategory(activeCategory);

  return (
    <main id="main-content" className="page-container">
      <section className="gallery-header">
        <div>
          <h1 className="page-title">Product Catalog</h1>
          <p className="page-subtitle">
            Select a garment or carry blank to inspect print specifications and customize artwork directly in your browser.
          </p>
        </div>

        <div className="filter-tabs" role="tablist" aria-label="Product categories">
          {PRODUCT_CATEGORIES.map((category) => {
            const count =
              category.id === 'all'
                ? PRODUCTS.length
                : getProductsByCategory(category.id).length;
            const isActive = category.id === activeCategory;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`filter-tab ${isActive ? 'is-active' : ''}`}
                onClick={() => onSelectCategory(category.id)}
              >
                <span>{category.label}</span>
                <span className="filter-count">{count}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="product-grid" aria-label="Customizable blank products">
        {filteredProducts.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onSelectProduct={onSelectProduct}
            onOpenStudio={(productId, colorwayId) =>
              onOpenStudio(productId, colorwayId)
            }
          />
        ))}
      </section>

      {savedProjects.length > 0 && (
        <section className="saved-drafts-section" aria-label="Saved browser drafts">
          <div className="section-heading-row">
            <h2 className="section-heading">Saved Browser Drafts</h2>
            <span className="section-caption">Stored locally in IndexedDB</span>
          </div>

          <div className="drafts-grid">
            {savedProjects.map((project) => {
              const product = getProductById(project.productId);
              const colorway = product?.colorways.find(
                (c) => c.id === project.colorwayId
              );
              const layerCount = Array.isArray(project.layers)
                ? project.layers.length
                : project.artworkId
                  ? 1
                  : 0;

              return (
                <div key={project.id} className="draft-card">
                  <div className="draft-card-info">
                    <span className="draft-card-title">
                      {project.name || product?.name || 'Untitled Draft'}
                    </span>
                    <span className="draft-card-meta">
                      {product ? product.name : `Unknown product (${project.productId})`} ·{' '}
                      {colorway?.name ?? project.colorwayId} · {layerCount}{' '}
                      {layerCount === 1 ? 'layer' : 'layers'} ·{' '}
                      {formatUpdatedDate(project.updatedAt)}
                    </span>
                  </div>
                  <div className="draft-card-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={!product}
                      onClick={() =>
                        onOpenStudio(project.productId, project.colorwayId, project.id)
                      }
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onDeleteProject(project.id)}
                      aria-label={`Delete ${project.name || 'draft'}`}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
