import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import manifestJson from '../data/manifest.json';
import type { Manifest } from '../types';
import { useProgress } from '../context/ProgressContext';
import { formatNumber } from '../lib/map';
import { CompassRose } from './Brand';
import { SlidersIcon } from './icons';
import { ProgressDialog } from './ProgressDialog';

const manifest = manifestJson as Manifest;

const navClass = ({ isActive }: { isActive: boolean }) =>
  `relative inline-flex h-16 items-center text-[13px] tracking-wide transition-colors ${
    isActive ? 'text-ivory' : 'text-mist hover:text-ivory'
  }`;

export function SiteHeader() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { totalDone } = useProgress();

  return (
    <>
      <header className="sticky top-0 z-[1200] border-b border-line bg-obsidian/95">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-4 px-4 sm:gap-5 sm:px-6 lg:px-10">
          <Link to="/" className="group flex items-center gap-2.5 text-brass sm:gap-3" aria-label="Game Maps — home">
            <CompassRose className="h-8 w-8 transition-transform duration-500 group-hover:rotate-45" />
            <span className="leading-none">
              <span className="block whitespace-nowrap font-display text-[15px] font-semibold tracking-[0.16em] text-ivory">
                GAME MAPS
              </span>
              <span className="mt-1 hidden font-mono text-[10px] uppercase tracking-[0.2em] text-faint sm:block">
                Companion atlas
              </span>
            </span>
          </Link>

          <span className="hidden h-7 w-px bg-line sm:block" aria-hidden="true" />

          <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-7">
            <span className="hidden sm:contents">
              <NavLink to="/" end className={navClass}>
                {({ isActive }) => (
                  <>
                    Atlas
                    {isActive && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-brass" aria-hidden="true" />}
                  </>
                )}
              </NavLink>
            </span>
            <NavLink to="/sources" className={navClass}>
              {({ isActive }) => (
                <>
                  <span className="sm:hidden">Sources</span>
                  <span className="hidden sm:inline">Sources &amp; contradictions</span>
                  {isActive && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-brass" aria-hidden="true" />}
                </>
              )}
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-2.5 sm:gap-5">
            <span className="hidden font-mono text-[11px] text-faint tabular lg:inline">
              <span className="text-brasslight">{formatNumber(totalDone)}</span> / {formatNumber(manifest.totals.tracked)} marked
            </span>
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 border border-linestrong px-2.5 text-[12px] text-ivory transition-colors hover:border-brass/70 hover:text-brasslight sm:gap-2 sm:px-3"
            >
              <SlidersIcon className="h-4 w-4" />
              <span>Progress</span>
            </button>
          </div>
        </div>
      </header>
      <ProgressDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </>
  );
}
