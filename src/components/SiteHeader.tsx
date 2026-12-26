import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import manifestJson from '../data/manifest.json';
import type { Manifest } from '../types';
import { useProgress } from '../context/ProgressContext';
import { formatNumber } from '../lib/map';
import { CompassRose } from './Brand';
import { SlidersIcon } from './icons';
import { ProgressDialog } from './ProgressDialog';

const manifest = manifestJson as Manifest;

const navClass = ({ isActive }: { isActive: boolean }) =>
  `relative inline-flex h-14 items-center text-[13.5px] transition-colors ${
    isActive ? 'text-ivory' : 'text-mist hover:text-ivory'
  }`;

export function SiteHeader() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { totalDone, warning } = useProgress();
  const { pathname } = useLocation();
  const gamesActive = pathname === '/' || pathname === '/fefw' || pathname === '/ffr' || pathname === '/ff16';

  return (
    <>
      <header className="sticky top-0 z-[1200] border-b border-line bg-obsidian">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-2.5 px-4 sm:gap-5 sm:px-6 lg:px-10">
          <Link to="/" className="flex shrink-0 items-center gap-1.5 text-brass sm:gap-2" aria-label="Game Maps home">
            <CompassRose className="h-5 w-5 sm:h-6 sm:w-6" />
            <span className="whitespace-nowrap text-[14px] font-semibold tracking-tight text-ivory sm:text-[15px]">
              Game Maps
            </span>
          </Link>

          <span className="hidden h-5 w-px bg-line sm:block" aria-hidden="true" />

          <nav aria-label="Primary" className="flex items-center gap-3 sm:gap-6">
            <Link to="/" className={navClass({ isActive: gamesActive })}>
              Games
              {gamesActive && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-brass" aria-hidden="true" />}
            </Link>
            <NavLink to="/sources" className={navClass}>
              {({ isActive }) => (
                <>
                  Sources
                  {isActive && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-brass" aria-hidden="true" />}
                </>
              )}
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <span className="hidden font-mono text-[11px] text-faint tabular lg:inline">
              <span className="text-brasslight">{formatNumber(totalDone)}</span> / {formatNumber(manifest.totals.tracked)}{' '}
              marked
            </span>
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-linestrong px-2 text-[12.5px] text-ivory transition-colors hover:border-brass/70 hover:text-brasslight sm:gap-2 sm:px-3"
            >
              <SlidersIcon className="h-4 w-4" />
              <span>Progress</span>
            </button>
          </div>
        </div>
        {warning && <p role="alert" className="bg-panel px-4 py-2 text-ivory">{warning}</p>}
      </header>
      <ProgressDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </>
  );
}
