import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ArtworkLayer,
  DesignLayer,
  EditorDocumentState,
  LayerTransform,
  SavedProject,
  StoredArtwork,
  TextLayer,
  TextStyle,
} from '../types/customization';
import type { Product } from '../types/product';
import {
  computeArtworkRect,
  computePrintRect,
  measureImageBlob,
  triggerCanvasDownload,
} from '../services/canvasCompositor';
import {
  canRedo,
  canUndo,
  commitSnapshot,
  createHistory,
  moveLayerOrder,
  pushHistory,
  redoHistory,
  replacePresent,
  undoHistory,
  type HistoryState,
} from '../services/history';
import {
  createRecordId,
  deleteArtwork,
  formatStorageError,
  resolveProjectResolution,
  saveArtwork,
  saveProject,
  validateArtworkFile,
} from '../services/storage';
import {
  clampTransformToPrintArea,
  measureTextBlock,
} from '../services/transformEngine';
import { EditorToolbar } from './EditorToolbar';
import { ImageUploadControl } from './ImageUploadControl';
import { LayersPanel } from './LayersPanel';
import {
  ProductCanvas,
  STUDIO_CANVAS_HEIGHT,
  STUDIO_CANVAS_WIDTH,
  type CanvasExportHandle,
} from './ProductCanvas';
import { FONT_OPTIONS, TextEditorPanel } from './TextEditorPanel';

interface CustomizationWorkspaceProps {
  product: Product;
  initialColorwayId?: string;
  initialProject?: SavedProject;
  initialProjectMissingNotice?: string | null;
  artworks: StoredArtwork[];
  onArtworksChanged: () => Promise<void>;
  onProjectsChanged: () => Promise<void>;
  onProjectSaved?: (project: SavedProject) => Promise<void>;
  onBackToProduct: (productId: string) => void;
  onBackToGallery: () => void;
}

function buildInitialSetup(
  product: Product,
  initialColorwayId?: string,
  initialProject?: SavedProject,
  artworks: readonly StoredArtwork[] = []
): {
  doc: EditorDocumentState;
  projectName: string;
  warnings: string[];
} {
  const defaultColorway =
    product.colorways.find((c) => c.id === initialColorwayId) ??
    product.colorways[0]!;

  if (!initialProject) {
    return {
      doc: {
        colorwayId: defaultColorway.id,
        layers: [],
      },
      projectName: `${product.name} — ${defaultColorway.name}`,
      warnings: [],
    };
  }

  const validColorway =
    product.colorways.find((c) => c.id === initialProject.colorwayId)?.id ??
    defaultColorway.id;

  const resolution = resolveProjectResolution(
    initialProject,
    artworks,
    product.printArea,
    STUDIO_CANVAS_WIDTH,
    STUDIO_CANVAS_HEIGHT
  );

  const warnings: string[] = [];
  if (resolution.hasCorruptedStructure) {
    warnings.push(
      'Saved project layer data was malformed and has been reset to an empty canvas.'
    );
  }
  if (resolution.skippedCorruptedLayers > 0) {
    warnings.push(
      `${resolution.skippedCorruptedLayers} invalid layer ${
        resolution.skippedCorruptedLayers === 1 ? 'entry was' : 'entries were'
      } skipped while loading this project.`
    );
  }

  return {
    doc: {
      colorwayId: validColorway,
      layers: resolution.layers,
    },
    projectName:
      initialProject.name?.trim() || `${product.name} — ${defaultColorway.name}`,
    warnings,
  };
}

export function CustomizationWorkspace({
  product,
  initialColorwayId,
  initialProject,
  initialProjectMissingNotice = null,
  artworks,
  onArtworksChanged,
  onProjectsChanged,
  onProjectSaved,
  onBackToProduct,
  onBackToGallery,
}: CustomizationWorkspaceProps) {
  const exportHandleRef = useRef<CanvasExportHandle | null>(null);
  const measureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const textEditBurstRef = useRef<{ layerId: string; timestamp: number } | null>(
    null
  );
  const activeProjectIdRef = useRef<string>(
    initialProject?.id ?? createRecordId('proj')
  );

  const initialSetup = useMemo(
    () => buildInitialSetup(product, initialColorwayId, initialProject, artworks),
    // Computed once per mounted key / explicit reset effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [projectId, setProjectId] = useState<string>(activeProjectIdRef.current);
  const [projectName, setProjectName] = useState<string>(initialSetup.projectName);
  const [history, setHistory] = useState<HistoryState<EditorDocumentState>>(() =>
    createHistory(initialSetup.doc)
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(() => {
    const last = initialSetup.doc.layers[initialSetup.doc.layers.length - 1];
    return last ? last.id : null;
  });
  const [showPrintArea, setShowPrintArea] = useState<boolean>(
    initialProject?.showPrintArea ?? true
  );

  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [loadWarnings, setLoadWarnings] = useState<string[]>(initialSetup.warnings);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    initialProjectMissingNotice
  );

  const printRect = computePrintRect(
    STUDIO_CANVAS_WIDTH,
    STUDIO_CANVAS_HEIGHT,
    product.printArea
  );

  const getMeasureContext = useCallback((): CanvasRenderingContext2D | null => {
    if (!measureCanvasRef.current && typeof document !== 'undefined') {
      measureCanvasRef.current = document.createElement('canvas');
    }
    return measureCanvasRef.current?.getContext('2d') ?? null;
  }, []);

  // Re-initialize only when navigating to a different product or opening a different saved project
  useEffect(() => {
    if (initialProject && initialProject.id === activeProjectIdRef.current) {
      return;
    }

    const nextId = initialProject?.id ?? createRecordId('proj');
    activeProjectIdRef.current = nextId;
    const setup = buildInitialSetup(
      product,
      initialColorwayId,
      initialProject,
      artworks
    );

    setProjectId(nextId);
    setProjectName(setup.projectName);
    setHistory(createHistory(setup.doc));
    const lastLayer = setup.doc.layers[setup.doc.layers.length - 1];
    setSelectedLayerId(lastLayer ? lastLayer.id : null);
    setShowPrintArea(initialProject?.showPrintArea ?? true);
    setUploadError(null);
    setLoadWarnings(setup.warnings);
    setStatusMessage(initialProjectMissingNotice);
    textEditBurstRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id, initialColorwayId, initialProject?.id, initialProjectMissingNotice]);

  const doc = history.present;
  const activeColorway =
    product.colorways.find((c) => c.id === doc.colorwayId) ??
    product.colorways[0]!;
  const selectedLayer =
    doc.layers.find((layer) => layer.id === selectedLayerId) ?? null;

  const missingArtworkIds = useMemo(() => {
    const ids: string[] = [];
    for (const layer of doc.layers) {
      if (
        layer.type === 'artwork' &&
        !artworks.some((asset) => asset.id === layer.artworkId) &&
        !ids.includes(layer.artworkId)
      ) {
        ids.push(layer.artworkId);
      }
    }
    return ids;
  }, [doc.layers, artworks]);

  const commitChange = useCallback(
    (updater: (prev: EditorDocumentState) => EditorDocumentState) => {
      textEditBurstRef.current = null;
      setHistory((prevHistory) =>
        pushHistory(prevHistory, updater(prevHistory.present))
      );
    },
    []
  );

  const handleUndo = useCallback(() => {
    textEditBurstRef.current = null;
    setHistory((prev) => {
      const next = undoHistory(prev);
      setSelectedLayerId((currentSelected) =>
        currentSelected &&
        next.present.layers.some((l) => l.id === currentSelected)
          ? currentSelected
          : next.present.layers[next.present.layers.length - 1]?.id ?? null
      );
      return next;
    });
    setStatusMessage('Undid last change.');
  }, []);

  const handleRedo = useCallback(() => {
    textEditBurstRef.current = null;
    setHistory((prev) => {
      const next = redoHistory(prev);
      setSelectedLayerId((currentSelected) =>
        currentSelected &&
        next.present.layers.some((l) => l.id === currentSelected)
          ? currentSelected
          : next.present.layers[next.present.layers.length - 1]?.id ?? null
      );
      return next;
    });
    setStatusMessage('Redid change.');
  }, []);

  const handleDeleteLayer = useCallback(
    (layerId: string) => {
      commitChange((prev) => ({
        ...prev,
        layers: prev.layers.filter((layer) => layer.id !== layerId),
      }));
      setSelectedLayerId((prevSelected) =>
        prevSelected === layerId ? null : prevSelected
      );
      setStatusMessage('Deleted layer.');
    },
    [commitChange]
  );

  const handleNudgeLayer = useCallback(
    (layerId: string, dx: number, dy: number) => {
      commitChange((prev) => ({
        ...prev,
        layers: prev.layers.map((layer) =>
          layer.id === layerId
            ? {
                ...layer,
                transform: clampTransformToPrintArea(
                  {
                    ...layer.transform,
                    x: layer.transform.x + dx,
                    y: layer.transform.y + dy,
                  },
                  printRect
                ),
              }
            : layer
        ),
      }));
    },
    [commitChange, printRect]
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTextInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        if (isTextInput) return;
        event.preventDefault();
        if (event.shiftKey) {
          if (canRedo(history)) handleRedo();
        } else if (canUndo(history)) {
          handleUndo();
        }
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        if (isTextInput) return;
        event.preventDefault();
        if (canRedo(history)) handleRedo();
        return;
      }

      if (
        (event.key === 'Delete' || event.key === 'Backspace') &&
        !isTextInput &&
        selectedLayerId
      ) {
        event.preventDefault();
        handleDeleteLayer(selectedLayerId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [history, selectedLayerId, handleUndo, handleRedo, handleDeleteLayer]);

  const createArtworkLayerFromRecord = useCallback(
    (record: StoredArtwork, offsetIndex: number): ArtworkLayer => {
      const baseRect = computeArtworkRect(
        printRect,
        record.width,
        record.height,
        0.72
      );
      const stagger = (offsetIndex % 4) * 14;
      const transform = clampTransformToPrintArea(
        {
          x: baseRect.x + baseRect.width / 2 + stagger,
          y: baseRect.y + baseRect.height / 2 + stagger,
          width: baseRect.width,
          height: baseRect.height,
          rotation: 0,
        },
        printRect
      );

      return {
        id: createRecordId('layer'),
        type: 'artwork',
        name: record.name,
        artworkId: record.id,
        visible: true,
        naturalWidth: record.width,
        naturalHeight: record.height,
        transform,
      };
    },
    [printRect]
  );

  const handleUploadFiles = async (files: FileList | File[]) => {
    const fileList = Array.from(files);
    if (fileList.length === 0) return;

    setIsUploading(true);
    setUploadError(null);
    setStatusMessage(null);

    const addedLayers: ArtworkLayer[] = [];
    const errors: string[] = [];

    try {
      for (let i = 0; i < fileList.length; i += 1) {
        const file = fileList[i]!;
        const validationError = validateArtworkFile(file);
        if (validationError) {
          errors.push(validationError);
          continue;
        }

        try {
          const dimensions = await measureImageBlob(file);
          const record: StoredArtwork = {
            id: createRecordId('art'),
            name: file.name,
            mimeType: file.type || 'image/png',
            sizeBytes: file.size,
            width: dimensions.width,
            height: dimensions.height,
            blob: file,
            createdAt: Date.now() + i,
          };
          await saveArtwork(record);
          addedLayers.push(
            createArtworkLayerFromRecord(
              record,
              doc.layers.length + addedLayers.length
            )
          );
        } catch (err) {
          errors.push(
            formatStorageError(
              err,
              `"${file.name}" could not be decoded as a valid image.`
            )
          );
        }
      }

      if (addedLayers.length > 0) {
        await onArtworksChanged();
        commitChange((prev) => ({
          ...prev,
          layers: [...prev.layers, ...addedLayers],
        }));
        setSelectedLayerId(addedLayers[addedLayers.length - 1]!.id);
        setStatusMessage(
          addedLayers.length === 1
            ? `Added "${addedLayers[0]!.name}" to canvas.`
            : `Added ${addedLayers.length} artwork layers to canvas.`
        );
      }

      if (errors.length > 0) {
        setUploadError(errors[0]!);
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddArtworkLayer = (artwork: StoredArtwork) => {
    const layer = createArtworkLayerFromRecord(artwork, doc.layers.length);
    commitChange((prev) => ({
      ...prev,
      layers: [...prev.layers, layer],
    }));
    setSelectedLayerId(layer.id);
    setStatusMessage(`Added "${artwork.name}" layer.`);
  };

  const handleDeleteArtworkAsset = async (artworkId: string) => {
    try {
      await deleteArtwork(artworkId);
      const hasLinkedLayers = doc.layers.some(
        (l) => l.type === 'artwork' && l.artworkId === artworkId
      );
      if (hasLinkedLayers) {
        commitChange((prev) => ({
          ...prev,
          layers: prev.layers.filter(
            (l) => !(l.type === 'artwork' && l.artworkId === artworkId)
          ),
        }));
      }
      await onArtworksChanged();
      setStatusMessage('Removed asset from browser storage.');
    } catch (err) {
      setUploadError(
        formatStorageError(err, 'Unable to delete asset from IndexedDB.')
      );
    }
  };

  const handleAddTextLayer = () => {
    const defaultStyle: TextStyle = {
      content: 'Studio Text',
      fontFamily: FONT_OPTIONS[0]!.value,
      fontSize: 26,
      fontWeight: '600',
      color: activeColorway.isDark ? '#FFFFFF' : '#171717',
      align: 'center',
    };
    const measured = measureTextBlock(defaultStyle, getMeasureContext());
    const stagger = (doc.layers.length % 4) * 16;

    const transform = clampTransformToPrintArea(
      {
        x: printRect.x + printRect.width / 2,
        y: printRect.y + printRect.height / 2 + stagger,
        width: measured.width,
        height: measured.height,
        rotation: 0,
      },
      printRect
    );

    const textCount = doc.layers.filter((l) => l.type === 'text').length + 1;
    const layer: TextLayer = {
      id: createRecordId('layer'),
      type: 'text',
      name: `Text ${textCount}`,
      visible: true,
      transform,
      text: defaultStyle,
    };

    commitChange((prev) => ({
      ...prev,
      layers: [...prev.layers, layer],
    }));
    setSelectedLayerId(layer.id);
    setStatusMessage(`Added "${layer.name}" layer.`);
  };

  const handleUpdateTextLayer = (layerId: string, patch: Partial<TextStyle>) => {
    const isContentOnly =
      Object.keys(patch).length === 1 && 'content' in patch;
    const now = Date.now();
    const shouldCoalesce =
      isContentOnly &&
      textEditBurstRef.current !== null &&
      textEditBurstRef.current.layerId === layerId &&
      now - textEditBurstRef.current.timestamp < 500;

    if (isContentOnly) {
      textEditBurstRef.current = { layerId, timestamp: now };
    } else {
      textEditBurstRef.current = null;
    }

    const applyPatch = (prev: EditorDocumentState): EditorDocumentState => ({
      ...prev,
      layers: prev.layers.map((layer) => {
        if (layer.id !== layerId || layer.type !== 'text') return layer;
        const nextStyle: TextStyle = { ...layer.text, ...patch };
        const measured = measureTextBlock(nextStyle, getMeasureContext());
        const nextTransform = clampTransformToPrintArea(
          {
            ...layer.transform,
            width: measured.width,
            height: measured.height,
          },
          printRect
        );
        return {
          ...layer,
          text: nextStyle,
          transform: nextTransform,
        };
      }),
    });

    setHistory((prevHistory) =>
      shouldCoalesce
        ? replacePresent(prevHistory, applyPatch(prevHistory.present))
        : pushHistory(prevHistory, applyPatch(prevHistory.present))
    );
  };

  const handleLiveTransformLayer = useCallback(
    (layerId: string, nextTransform: LayerTransform) => {
      setHistory((prevHistory) =>
        replacePresent(prevHistory, {
          ...prevHistory.present,
          layers: prevHistory.present.layers.map((layer) => {
            if (layer.id !== layerId) return layer;
            if (layer.type === 'text') {
              const scaleFactor =
                nextTransform.width / Math.max(1, layer.transform.width);
              const nextFontSize =
                Math.abs(scaleFactor - 1) > 0.01
                  ? Math.max(
                      12,
                      Math.min(160, Math.round(layer.text.fontSize * scaleFactor))
                    )
                  : layer.text.fontSize;
              return {
                ...layer,
                transform: nextTransform,
                text: { ...layer.text, fontSize: nextFontSize },
              };
            }
            return { ...layer, transform: nextTransform };
          }),
        })
      );
    },
    []
  );

  const handleCommitTransformGesture = useCallback(
    (baselineLayers: DesignLayer[], finalLayers: DesignLayer[]) => {
      setHistory((prevHistory) =>
        commitSnapshot(
          prevHistory,
          { ...prevHistory.present, layers: baselineLayers },
          { ...prevHistory.present, layers: finalLayers }
        )
      );
    },
    []
  );

  const handleMoveLayer = (
    layerId: string,
    direction: 'forward' | 'backward'
  ) => {
    commitChange((prev) => ({
      ...prev,
      layers: moveLayerOrder(prev.layers, layerId, direction),
    }));
  };

  const handleToggleVisibility = (layerId: string) => {
    commitChange((prev) => ({
      ...prev,
      layers: prev.layers.map((layer) =>
        layer.id === layerId ? { ...layer, visible: !layer.visible } : layer
      ),
    }));
  };

  const handleRenameLayer = (layerId: string, nextName: string) => {
    commitChange((prev) => ({
      ...prev,
      layers: prev.layers.map((layer) =>
        layer.id === layerId ? { ...layer, name: nextName } : layer
      ),
    }));
  };

  const handleCenterSelected = () => {
    if (!selectedLayer) return;
    commitChange((prev) => ({
      ...prev,
      layers: prev.layers.map((layer) =>
        layer.id === selectedLayer.id
          ? {
              ...layer,
              transform: clampTransformToPrintArea(
                {
                  ...layer.transform,
                  x: printRect.x + printRect.width / 2,
                  y: printRect.y + printRect.height / 2,
                },
                printRect
              ),
            }
          : layer
      ),
    }));
  };

  const handleResetRotation = () => {
    if (!selectedLayer) return;
    commitChange((prev) => ({
      ...prev,
      layers: prev.layers.map((layer) =>
        layer.id === selectedLayer.id
          ? {
              ...layer,
              transform: clampTransformToPrintArea(
                { ...layer.transform, rotation: 0 },
                printRect
              ),
            }
          : layer
      ),
    }));
  };

  const handleScaleSelected = (factor: number) => {
    if (!selectedLayer) return;
    commitChange((prev) => ({
      ...prev,
      layers: prev.layers.map((layer) => {
        if (layer.id !== selectedLayer.id) return layer;
        const nextTransform = clampTransformToPrintArea(
          {
            ...layer.transform,
            width: layer.transform.width * factor,
            height: layer.transform.height * factor,
          },
          printRect
        );
        if (layer.type === 'text') {
          const actualFactor =
            nextTransform.width / Math.max(1, layer.transform.width);
          return {
            ...layer,
            transform: nextTransform,
            text: {
              ...layer.text,
              fontSize: Math.max(
                12,
                Math.min(160, Math.round(layer.text.fontSize * actualFactor))
              ),
            },
          };
        }
        return { ...layer, transform: nextTransform };
      }),
    }));
  };

  const handleSaveDraft = async () => {
    setIsSaving(true);
    setStatusMessage(null);
    try {
      const cleanName =
        projectName.trim() || `${product.name} — ${activeColorway.name}`;
      const draft: SavedProject = {
        id: projectId,
        name: cleanName,
        productId: product.id,
        colorwayId: activeColorway.id,
        layers: doc.layers,
        showPrintArea,
        updatedAt: Date.now(),
      };
      await saveProject(draft);
      if (onProjectSaved) {
        await onProjectSaved(draft);
      } else {
        await onProjectsChanged();
      }
      setStatusMessage('Draft saved to IndexedDB.');
    } catch (err) {
      setStatusMessage(
        formatStorageError(err, 'Failed to save draft in browser storage.')
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportPng = async () => {
    const exportCanvas = exportHandleRef.current?.exportCleanPng();
    if (!exportCanvas) {
      setStatusMessage('Preview is still loading; please try exporting again.');
      return;
    }
    try {
      const filename = `${product.id}-${activeColorway.id}-design.png`;
      await triggerCanvasDownload(exportCanvas, filename);
      setStatusMessage(`Exported ${filename}.`);
    } catch {
      setStatusMessage('Unable to export PNG preview in this browser.');
    }
  };

  return (
    <main id="main-content" className="workspace-page">
      <div className="workspace-topbar">
        <div className="workspace-topbar-left">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onBackToGallery}
          >
            ← Catalog
          </button>
          <span className="topbar-divider" aria-hidden="true">/</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onBackToProduct(product.id)}
          >
            {product.name}
          </button>
          <span className="topbar-divider" aria-hidden="true">/</span>
          <label htmlFor="workspace-project-name" className="sr-only">
            Project name
          </label>
          <input
            id="workspace-project-name"
            type="text"
            className="workspace-project-input"
            value={projectName}
            maxLength={80}
            aria-label="Project name"
            onChange={(e) => setProjectName(e.target.value)}
          />
        </div>

        <div className="workspace-topbar-actions">
          <div className="topbar-action-group" role="group" aria-label="History">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!canUndo(history)}
              onClick={handleUndo}
            >
              Undo
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!canRedo(history)}
              onClick={handleRedo}
            >
              Redo
            </button>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={isSaving}
            onClick={handleSaveDraft}
          >
            {isSaving ? 'Saving…' : 'Save draft to browser'}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleExportPng}
          >
            Export PNG preview
          </button>
        </div>
      </div>

      {(statusMessage || loadWarnings.length > 0 || missingArtworkIds.length > 0) && (
        <div className="workspace-notices">
          {statusMessage && (
            <p className="status-feedback" role="status" aria-live="polite">
              {statusMessage}
            </p>
          )}
          {loadWarnings.map((warning) => (
            <p key={warning} className="workspace-alert" role="alert">
              {warning}
            </p>
          ))}
          {missingArtworkIds.length > 0 && (
            <p className="workspace-alert" role="alert">
              {missingArtworkIds.length} artwork{' '}
              {missingArtworkIds.length === 1 ? 'asset referenced' : 'assets referenced'}{' '}
              by this project could not be found in IndexedDB.
            </p>
          )}
        </div>
      )}

      <div className="workspace-layout">
        <section className="workspace-canvas-stage" aria-label="Product mockup preview">
          <ProductCanvas
            product={product}
            colorway={activeColorway}
            layers={doc.layers}
            selectedLayerId={selectedLayerId}
            artworks={artworks}
            showPrintArea={showPrintArea}
            onSelectLayer={setSelectedLayerId}
            onLiveTransformLayer={handleLiveTransformLayer}
            onCommitTransformGesture={handleCommitTransformGesture}
            onNudgeLayer={handleNudgeLayer}
            exportHandleRef={exportHandleRef}
          />
          <div className="stage-caption-bar">
            <span>
              {selectedLayer
                ? `Selected: ${selectedLayer.name} — drag, resize corners, rotate top handle, or use arrow keys`
                : doc.layers.length > 0
                  ? 'Click an element on the print zone to select and transform it.'
                  : 'Empty canvas — add an artwork image or text layer from the panel.'}
            </span>
            <span className="mono-caption">
              {product.sku} · {activeColorway.name}
            </span>
          </div>
        </section>

        <aside className="workspace-sidebar" aria-label="Customization controls">
          <ImageUploadControl
            artworks={artworks}
            isUploading={isUploading}
            errorMessage={uploadError}
            onUploadFiles={handleUploadFiles}
            onAddArtworkLayer={handleAddArtworkLayer}
            onDeleteArtwork={handleDeleteArtworkAsset}
            onAddTextLayer={handleAddTextLayer}
          />

          <LayersPanel
            layers={doc.layers}
            selectedLayerId={selectedLayerId}
            missingArtworkIds={missingArtworkIds}
            onSelectLayer={setSelectedLayerId}
            onMoveLayer={handleMoveLayer}
            onToggleVisibility={handleToggleVisibility}
            onRenameLayer={handleRenameLayer}
            onDeleteLayer={handleDeleteLayer}
          />

          {selectedLayer?.type === 'text' && (
            <TextEditorPanel
              layer={selectedLayer}
              onUpdateText={handleUpdateTextLayer}
            />
          )}

          <EditorToolbar
            product={product}
            activeColorway={activeColorway}
            selectedLayer={selectedLayer}
            showPrintArea={showPrintArea}
            onSelectColorway={(colorwayId) =>
              commitChange((prev) => ({ ...prev, colorwayId }))
            }
            onCenterSelected={handleCenterSelected}
            onResetRotation={handleResetRotation}
            onScaleSelected={handleScaleSelected}
            onTogglePrintArea={setShowPrintArea}
          />
        </aside>
      </div>
    </main>
  );
}
