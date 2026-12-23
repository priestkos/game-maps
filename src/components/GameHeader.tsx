import { Link } from 'react-router-dom';
import type { GameSummary } from '../types';
import { GameMark } from './Brand';

export function GamePageHeader({
  summary,
  lede,
  stats,
}: {
  summary: GameSummary;
  lede: string;
  stats: { label: string; value: string }[];
}) {
  return (
    <header className="relative border-b border-line">
      <div className="cartographic-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div className="relative mx-auto max-w-[1600px] px-4 pb-8 pt-7 sm:px-6 lg:px-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 font-mono text-[11px] text-faint">
          <Link to="/" className="transition-colors hover:text-brass">
            Atlas
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-mist">{summary.world}</span>
        </nav>

        <div className="mt-5 grid gap-x-10 gap-y-7 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <div className="flex items-center gap-3" style={{ color: summary.accent }}>
              <GameMark game={summary.id} className="h-8 w-8" />
              <p className="font-mono text-[11px] uppercase tracking-[0.18em]">
                Plate {summary.plate} · {summary.world}
              </p>
            </div>
            <h1 className="mt-3 font-display text-[clamp(2rem,4.2vw,3.35rem)] leading-[1.04] text-ivory">
              {summary.title}
            </h1>
            <p className="mt-4 max-w-[64ch] text-[14px] leading-relaxed text-mist">{lede}</p>
          </div>

          <dl className="grid grid-cols-4 gap-px border border-line bg-line lg:col-span-5 lg:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="bg-panel px-3 py-2.5 sm:px-4 sm:py-3">
                <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-faint sm:text-[10.5px] sm:tracking-[0.12em]">
                  {stat.label}
                </dt>
                <dd className="mt-1.5 font-display text-[20px] leading-none text-ivory tabular sm:text-[24px]">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </header>
  );
}

export interface GameTab {
  id: string;
  label: string;
  count?: number;
}

export function GameTabs({
  tabs,
  active,
  onChange,
  accent,
  label,
}: {
  tabs: GameTab[];
  active: string;
  onChange: (tabId: string) => void;
  accent: string;
  label: string;
}) {
  return (
    <div className="border-b border-line bg-obsidian">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-10">
        <div role="tablist" aria-label={label} className="no-scrollbar -mb-px flex gap-5 overflow-x-auto sm:gap-7">
          {tabs.map((tab) => {
            const selected = tab.id === active;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                onClick={() => onChange(tab.id)}
                className={`relative flex h-12 shrink-0 items-center gap-2 whitespace-nowrap text-[13px] tracking-wide transition-colors ${
                  selected ? 'text-ivory' : 'text-mist hover:text-ivory'
                }`}
              >
                {tab.label}
                {tab.count != null && (
                  <span className={`font-mono text-[11px] tabular ${selected ? 'text-brass' : 'text-faint'}`}>
                    {tab.count}
                  </span>
                )}
                {selected && (
                  <span
                    className="absolute inset-x-0 bottom-0 h-[2px]"
                    style={{ backgroundColor: accent }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
