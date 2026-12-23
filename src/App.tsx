import { useEffect } from 'react';
import { HashRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { ProgressProvider } from './context/ProgressContext';
import { SiteHeader } from './components/SiteHeader';
import { SiteFooter } from './components/SiteFooter';
import { LandingPage } from './pages/LandingPage';
import { FefwPage } from './pages/FefwPage';
import { FfrPage } from './pages/FfrPage';
import { Ff16Page } from './pages/Ff16Page';
import { SourcesPage } from './pages/SourcesPage';

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, search]);
  return null;
}

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-[820px] px-4 py-24 sm:px-6 lg:px-10 lg:py-32">
      <p className="kicker">404 · Off the chart</p>
      <h1 className="mt-4 font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.05] text-ivory">
        That page is not on this map.
      </h1>
      <p className="mt-4 max-w-[52ch] text-[14px] leading-relaxed text-mist">
        The address does not match a world in the atlas. Return to the index and choose one of the three plates.
      </p>
      <Link to="/" className="btn btn-primary mt-7">
        Back to the atlas
      </Link>
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/fefw" element={<FefwPage />} />
      <Route path="/ffr" element={<FfrPage />} />
      <Route path="/ff16" element={<Ff16Page />} />
      <Route path="/sources" element={<SourcesPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ProgressProvider>
      <HashRouter>
        <ScrollToTop />
        <div className="atlas-paper flex min-h-screen flex-col">
          <button
            type="button"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[1300] focus:border focus:border-brass focus:bg-obsidian focus:px-4 focus:py-2 focus:text-[13px] focus:text-brass"
            onClick={() => {
              const main = document.getElementById('main');
              main?.focus();
              main?.scrollIntoView({ block: 'start' });
            }}
          >
            Skip to content
          </button>
          <SiteHeader />
          <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
            <AppRoutes />
          </main>
          <SiteFooter />
        </div>
      </HashRouter>
    </ProgressProvider>
  );
}
