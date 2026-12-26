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
    <header className="border-b border-line">
      <div className="mx-auto max-w-[1600px] px-4 pb-6 pt-5 sm:px-6 lg:px-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12px] text-faint">
          <Link to="/" className="transition-colors hover:text-ivory">
            Games
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-mist">{summary.world}</span>
        </nav>

        <div className="mt-3 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span style={{ color: summary.accent }}>
                <GameMark game={summary.id} className="h-5 w-5" />
              </span>
              <p className="text-[12px] font-medium text-faint">
                {summary.series} · {summary.world}
              </p>
            </div>
            <h1 className="mt-1.5 text-[clamp(1.75rem,3.2vw,2.5rem)] font-semibold leading-[1.12] tracking-[-0.025em] text-ivory">
              {summary.title}
            </h1>
            <p className="mt-2 max-w-[70ch] text-[14px] leading-relaxed text-mist">{lede}</p>
          </div>

          <dl className="grid shrink-0 grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="border-t border-line pt-2.5">
                <dt className="text-[11.5px] leading-tight text-faint">{stat.label}</dt>
                <dd className="mt-1 text-[22px] font-semibold leading-none tracking-[-0.01em] text-ivory tabular">
                  {stat.value}
                </dd>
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
        <div role="tablist" aria-label={label} className="no-scrollbar -mb-px flex flex-wrap gap-x-5 sm:gap-x-7">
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
                className={`relative flex h-11 shrink-0 items-center gap-2 whitespace-nowrap text-[13px] transition-colors ${
                  selected ? 'text-ivory' : 'text-mist hover:text-ivory'
                }`}
              >
                {tab.label}
                {tab.count != null && (
                  <span className={`font-mono text-[11.5px] tabular ${selected ? 'text-brass' : 'text-faint'}`}>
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
