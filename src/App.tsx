import { useCallback, useEffect, useState } from 'react';
import { getProductById, PRODUCTS } from './data/products';
import type { AppRoute, SavedProject, StoredArtwork } from './types/customization';
import {
  deleteProject,
  formatStorageError,
  listArtworks,
  listProjects,
} from './services/storage';
import { buildHashRoute, parseHashRoute } from './utils/router';
import { Header } from './components/Header';
import { ProductGallery } from './components/ProductGallery';
import { ProductSelectionScreen } from './components/ProductSelectionScreen';
import { CustomizationWorkspace } from './components/CustomizationWorkspace';

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '')
  );
  const [artworks, setArtworks] = useState<StoredArtwork[]>([]);
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>([]);
  const [isStorageReady, setIsStorageReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  const refreshArtworks = useCallback(async () => {
    const items = await listArtworks();
    setArtworks(items);
  }, []);

  const refreshProjects = useCallback(async () => {
    const items = await listProjects();
    setSavedProjects(items);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([refreshArtworks(), refreshProjects()])
      .then(() => {
        if (!cancelled) {
          setStorageError(null);
          setIsStorageReady(true);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setStorageError(
            formatStorageError(
              error,
              'Could not access browser IndexedDB storage. Drafts and uploads may not persist.'
            )
          );
          setIsStorageReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refreshArtworks, refreshProjects]);

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    const nextHash = buildHashRoute(nextRoute);
    if (typeof window !== 'undefined' && window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setRoute(nextRoute);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleProjectSaved = useCallback(
    async (saved: SavedProject) => {
      await refreshProjects();
      const targetRoute: AppRoute = {
        view: 'studio',
        productId: saved.productId,
        colorwayId: saved.colorwayId,
        projectId: saved.id,
      };
      const nextHash = buildHashRoute(targetRoute);
      if (typeof window !== 'undefined' && window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
      setRoute(targetRoute);
    },
    [refreshProjects]
  );

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      try {
        await deleteProject(projectId);
        await refreshProjects();
        setStorageError(null);
      } catch (error) {
        setStorageError(
          formatStorageError(error, 'Could not remove saved draft from IndexedDB.')
        );
      }
    },
    [refreshProjects]
  );

  const renderContent = () => {
    if (route.view === 'product') {
      const product = getProductById(route.productId) ?? PRODUCTS[0]!;
      return (
        <ProductSelectionScreen
          product={product}
          onBackToGallery={() => navigate({ view: 'gallery', category: 'all' })}
          onEnterStudio={(productId, colorwayId) =>
            navigate({ view: 'studio', productId, colorwayId })
          }
        />
      );
    }

    if (route.view === 'studio') {
      if (route.projectId && !isStorageReady) {
        return (
          <main id="main-content" className="page-container">
            <div className="loading-state-card" role="status">
              Loading saved project from browser storage…
            </div>
          </main>
        );
      }

      const product = getProductById(route.productId) ?? PRODUCTS[0]!;
      const initialProject = route.projectId
        ? savedProjects.find((p) => p.id === route.projectId)
        : undefined;
      const missingProjectNotice =
        route.projectId && isStorageReady && !initialProject
          ? `Saved project "${route.projectId}" was not found in browser storage. Starting a new draft.`
          : null;

      return (
        <CustomizationWorkspace
          product={product}
          initialColorwayId={route.colorwayId}
          initialProject={initialProject}
          initialProjectMissingNotice={missingProjectNotice}
          artworks={artworks}
          onArtworksChanged={refreshArtworks}
          onProjectsChanged={refreshProjects}
          onProjectSaved={handleProjectSaved}
          onBackToProduct={(productId) => navigate({ view: 'product', productId })}
          onBackToGallery={() => navigate({ view: 'gallery', category: 'all' })}
        />
      );
    }

    return (
      <ProductGallery
        activeCategory={route.category}
        savedProjects={savedProjects}
        onSelectCategory={(category) => navigate({ view: 'gallery', category })}
        onSelectProduct={(productId) => navigate({ view: 'product', productId })}
        onOpenStudio={(productId, colorwayId, projectId) =>
          navigate({ view: 'studio', productId, colorwayId, projectId })
        }
        onDeleteProject={(projectId) => {
          void handleDeleteProject(projectId);
        }}
      />
    );
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Header
        route={route}
        savedProjectCount={savedProjects.length}
        onNavigate={navigate}
      />
      {storageError && (
        <div className="global-alert-bar" role="alert">
          <span>{storageError}</span>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => setStorageError(null)}
          >
            Dismiss
          </button>
        </div>
      )}
      {renderContent()}
    </div>
  );
}

export default App;
