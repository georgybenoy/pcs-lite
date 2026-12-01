import type { DesignLayer } from '../types/customization';
import type { Product, ProductColorway } from '../types/product';

interface EditorToolbarProps {
  product: Product;
  activeColorway: ProductColorway;
  selectedLayer: DesignLayer | null;
  showPrintArea: boolean;
  onSelectColorway: (colorwayId: string) => void;
  onCenterSelected: () => void;
  onResetRotation: () => void;
  onScaleSelected: (factor: number) => void;
  onTogglePrintArea: (show: boolean) => void;
}

export function EditorToolbar({
  product,
  activeColorway,
  selectedLayer,
  showPrintArea,
  onSelectColorway,
  onCenterSelected,
  onResetRotation,
  onScaleSelected,
  onTogglePrintArea,
}: EditorToolbarProps) {
  return (
    <div className="editor-toolbar">
      <div className="panel-section">
        <div className="panel-section-header">
          <h2 className="panel-title">Garment & Guide</h2>
          <span className="panel-hint">{activeColorway.name}</span>
        </div>

        <div className="swatch-row swatch-row-lg" role="group" aria-label="Garment colorways">
          {product.colorways.map((colorway) => {
            const isSelected = colorway.id === activeColorway.id;
            return (
              <button
                key={colorway.id}
                type="button"
                className={`swatch-dot swatch-dot-lg ${isSelected ? 'is-selected' : ''}`}
                style={{ backgroundColor: colorway.hex }}
                aria-label={colorway.name}
                aria-pressed={isSelected}
                title={colorway.name}
                onClick={() => onSelectColorway(colorway.id)}
              />
            );
          })}
        </div>

        <label className="checkbox-inline">
          <input
            type="checkbox"
            checked={showPrintArea}
            onChange={(e) => onTogglePrintArea(e.target.checked)}
          />
          <span>
            Show print boundary ({product.printArea.physicalWidthCm} ×{' '}
            {product.printArea.physicalHeightCm} cm)
          </span>
        </label>
      </div>

      <div className="panel-section">
        <div className="panel-section-header">
          <h2 className="panel-title">Selected Element</h2>
          <span className="mono-caption">
            {selectedLayer
              ? `${Math.round(selectedLayer.transform.rotation)}°`
              : 'None'}
          </span>
        </div>

        {selectedLayer ? (
          <>
            <p className="transform-readout">
              {selectedLayer.name} · {Math.round(selectedLayer.transform.width)} ×{' '}
              {Math.round(selectedLayer.transform.height)} px · Pos (
              {Math.round(selectedLayer.transform.x)},{' '}
              {Math.round(selectedLayer.transform.y)})
            </p>
            <div className="toolbar-button-pair">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onScaleSelected(0.9)}
              >
                Scale -10%
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onScaleSelected(1.1)}
              >
                Scale +10%
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onCenterSelected}
              >
                Center
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onResetRotation}
              >
                Reset rotation
              </button>
            </div>
          </>
        ) : (
          <p className="empty-panel-note">
            Select a layer on the canvas or in the Layers list to move, resize, rotate, or center it.
          </p>
        )}
      </div>
    </div>
  );
}
