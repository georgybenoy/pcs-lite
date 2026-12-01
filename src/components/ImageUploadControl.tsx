import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import type { StoredArtwork } from '../types/customization';

interface ImageUploadControlProps {
  artworks: StoredArtwork[];
  isUploading: boolean;
  errorMessage: string | null;
  onUploadFiles: (files: FileList | File[]) => void;
  onAddArtworkLayer: (artwork: StoredArtwork) => void;
  onDeleteArtwork: (artworkId: string) => void;
  onAddTextLayer: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ImageUploadControl({
  artworks,
  isUploading,
  errorMessage,
  onUploadFiles,
  onAddArtworkLayer,
  onDeleteArtwork,
  onAddTextLayer,
}: ImageUploadControlProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onUploadFiles(event.target.files);
    }
    event.target.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragActive(true);
  };

  const handleDragLeave = () => {
    setIsDragActive(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragActive(false);
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      onUploadFiles(event.dataTransfer.files);
    }
  };

  return (
    <div className="panel-section">
      <div className="panel-section-header">
        <h2 className="panel-title">Add Elements</h2>
        <span className="panel-hint">Artwork & Text</span>
      </div>

      <div className="toolbar-button-stack">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onAddTextLayer}
        >
          + Add text layer
        </button>
      </div>

      <div
        className={`upload-dropzone ${isDragActive ? 'is-drag-active' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          id="artwork-upload-input"
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          className="sr-only"
          onChange={handleFileChange}
        />
        <p className="upload-dropzone-text">
          Drop one or more PNG, JPEG, WebP, or SVG files to add artwork layers.
        </p>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
        >
          {isUploading ? 'Processing…' : 'Upload artwork image'}
        </button>
      </div>

      {errorMessage && (
        <p className="field-error" role="alert">
          {errorMessage}
        </p>
      )}

      {artworks.length > 0 && (
        <div className="artwork-library">
          <span className="field-label">Stored browser assets</span>
          <ul className="artwork-list">
            {artworks.map((item) => (
              <li key={item.id} className="artwork-item">
                <button
                  type="button"
                  className="artwork-select-btn"
                  title="Add another instance of this image to canvas"
                  onClick={() => onAddArtworkLayer(item)}
                >
                  <span className="artwork-name">+ {item.name}</span>
                  <span className="artwork-meta">
                    {item.width} × {item.height}px · {formatFileSize(item.sizeBytes)}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => onDeleteArtwork(item.id)}
                  aria-label={`Remove asset ${item.name}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
