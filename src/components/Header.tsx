import type { AppRoute } from '../types/customization';

interface HeaderProps {
  route: AppRoute;
  savedProjectCount: number;
  onNavigate: (route: AppRoute) => void;
}

export function Header({ route, savedProjectCount, onNavigate }: HeaderProps) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a
          href="#/"
          className="brand-mark"
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ view: 'gallery', category: 'all' });
          }}
        >
          <span className="brand-square" aria-hidden="true" />
          <span className="brand-name">PCS Lite</span>
          <span className="brand-subtitle">Customization Studio</span>
        </a>

        <nav className="site-nav" aria-label="Primary">
          <button
            type="button"
            className={`nav-link ${route.view === 'gallery' ? 'is-active' : ''}`}
            aria-current={route.view === 'gallery' ? 'page' : undefined}
            onClick={() => onNavigate({ view: 'gallery', category: 'all' })}
          >
            Product Gallery
          </button>
          {route.view !== 'gallery' && (
            <span className="nav-status" aria-current="page">
              {route.view === 'product' ? 'Product Selection' : 'Workspace'}
            </span>
          )}
          <span className="draft-counter" title="Drafts saved locally in IndexedDB">
            {savedProjectCount} {savedProjectCount === 1 ? 'Draft' : 'Drafts'}
          </span>
        </nav>
      </div>
    </header>
  );
}
