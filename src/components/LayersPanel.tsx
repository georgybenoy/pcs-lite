import { useState } from 'react';
import type { DesignLayer } from '../types/customization';

interface LayersPanelProps {
  layers: readonly DesignLayer[];
  selectedLayerId: string | null;
  missingArtworkIds: readonly string[];
  onSelectLayer: (layerId: string) => void;
  onMoveLayer: (layerId: string, direction: 'forward' | 'backward') => void;
  onToggleVisibility: (layerId: string) => void;
  onRenameLayer: (layerId: string, nextName: string) => void;
  onDeleteLayer: (layerId: string) => void;
}

export function LayersPanel({
  layers,
  selectedLayerId,
  missingArtworkIds,
  onSelectLayer,
  onMoveLayer,
  onToggleVisibility,
  onRenameLayer,
  onDeleteLayer,
}: LayersPanelProps) {
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  // Render top-most layer first in the UI list
  const orderedLayers = [...layers].reverse();

  const commitRename = (layerId: string) => {
    const trimmed = draftName.trim();
    if (trimmed) {
      onRenameLayer(layerId, trimmed);
    }
    setEditingLayerId(null);
  };

  return (
    <div className="panel-section">
      <div className="panel-section-header">
        <h2 className="panel-title">Layers</h2>
        <span className="mono-caption">{layers.length} total</span>
      </div>

      {orderedLayers.length === 0 ? (
        <p className="empty-panel-note">
          No layers on canvas yet. Upload an artwork image or add a text layer above.
        </p>
      ) : (
        <ul className="layer-stack-list" aria-label="Design layers">
          {orderedLayers.map((layer, visualIndex) => {
            const isSelected = layer.id === selectedLayerId;
            const isTop = visualIndex === 0;
            const isBottom = visualIndex === orderedLayers.length - 1;
            const isRenaming = editingLayerId === layer.id;
            const isMissingAsset =
              layer.type === 'artwork' &&
              missingArtworkIds.includes(layer.artworkId);

            return (
              <li
                key={layer.id}
                className={`layer-row ${isSelected ? 'is-selected' : ''} ${
                  !layer.visible ? 'is-hidden-layer' : ''
                }`}
              >
                <div className="layer-row-main">
                  <span className="layer-type-tag" aria-hidden="true">
                    {layer.type === 'artwork' ? 'IMG' : 'TXT'}
                  </span>

                  {isRenaming ? (
                    <input
                      type="text"
                      className="layer-rename-input"
                      aria-label={`Rename ${layer.name}`}
                      value={draftName}
                      autoFocus
                      onChange={(e) => setDraftName(e.target.value)}
                      onBlur={() => commitRename(layer.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          commitRename(layer.id);
                        } else if (e.key === 'Escape') {
                          setEditingLayerId(null);
                        }
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      className="layer-select-btn"
                      aria-pressed={isSelected}
                      onClick={() => onSelectLayer(layer.id)}
                    >
                      <span className="layer-name">{layer.name}</span>
                    </button>
                  )}

                  {isMissingAsset && (
                    <span className="layer-missing-badge" title="Referenced image missing from IndexedDB">
                      Missing asset
                    </span>
                  )}
                </div>

                <div className="layer-row-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    disabled={isTop}
                    aria-label={`Move ${layer.name} forward`}
                    title="Bring forward"
                    onClick={() => onMoveLayer(layer.id, 'forward')}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    disabled={isBottom}
                    aria-label={`Move ${layer.name} backward`}
                    title="Send backward"
                    onClick={() => onMoveLayer(layer.id, 'backward')}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    aria-label={
                      layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`
                    }
                    onClick={() => onToggleVisibility(layer.id)}
                  >
                    {layer.visible ? 'Hide' : 'Show'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    aria-label={`Start renaming ${layer.name}`}
                    onClick={() => {
                      setEditingLayerId(layer.id);
                      setDraftName(layer.name);
                    }}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs btn-danger-ghost"
                    aria-label={`Delete ${layer.name}`}
                    onClick={() => onDeleteLayer(layer.id)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
