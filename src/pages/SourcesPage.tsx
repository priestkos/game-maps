import { Link } from 'react-router-dom';
import type { AuditData, AuditGame, SourceEntry } from '../types';
import { useJson } from '../hooks/useJson';
import { formatNumber } from '../lib/map';
import { GameMark } from '../components/Brand';
import { ContradictionPolicy, ContradictionsList, DefectsList } from '../components/Contradictions';
import { DataError, DataLoading } from '../components/ui';
import { ArrowUpRightIcon } from '../components/icons';

const scrollToId = (id: string) => {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

function SourceList({ sources }: { sources: SourceEntry[] }) {
  return (
    <ul className="mt-3 border-t border-line">
      {sources.map((source) => (
        <li key={source.id} className="border-b border-line py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            {source.url ? (
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-baseline gap-1.5 text-[13px] text-ivory underline decoration-line underline-offset-4 transition-colors hover:text-brasslight hover:decoration-brasslight"
              >
                {source.name}
                <ArrowUpRightIcon className="h-3.5 w-3.5 shrink-0 translate-y-0.5 text-faint" />
              </a>
            ) : (
              <span className="text-[13px] text-ivory">
                {source.name}
                <span className="ml-2 text-[10.5px] text-faint">bundled</span>
              </span>
            )}
            <span className="text-[11px] text-faint">{source.type}</span>
          </div>
          {source.role && <p className="mt-1 max-w-[70ch] text-[12px] leading-snug text-mist">{source.role}</p>}
        </li>
      ))}
    </ul>
  );
}

function AuditSection({ game }: { game: AuditGame }) {
  const primary = game.sources.filter((source) => source.group === 'primary');
  const secondary = game.sources.filter((source) => source.group !== 'primary');
  const total = game.counts.contradictions + game.counts.defects;
  const openLabel =
    game.id === 'fefw' ? "Open Fortune's Weave" : game.id === 'ffr' ? 'Open Resonance' : 'Open Final Fantasy XVI';
  return (
    <section id={`audit-${game.id}`} className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10 lg:py-12">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-[840px]">
            <div className="flex items-center gap-2.5" style={{ color: game.accent }}>
              <GameMark game={game.id} className="h-5 w-5" />
              <p className="text-[12px] font-medium text-faint">
                {game.world} · compiled {game.compiledAt}
              </p>
            </div>
            <h2 className="mt-1.5 text-[clamp(1.5rem,2.6vw,2rem)] font-semibold leading-tight tracking-[-0.02em] text-ivory">
              {game.title}
            </h2>
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-mist">{game.method}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <p className="text-[12.5px] text-faint">
              {game.counts.contradictions} conflicts
              {game.counts.defects > 0 ? ` · ${game.counts.defects} Game8 errors` : ''}
            </p>
            <Link to={`/${game.id}`} className="btn btn-outline btn-sm">
              {openLabel}
            </Link>
          </div>
        </div>

        {game.contradictions.length > 0 && (
          <>
            <h3 className="mt-9 border-t border-line pt-5 text-[17px] font-semibold text-ivory">
              Guide conflicts <span className="ml-1 font-mono text-[11px] font-normal text-faint">{game.counts.contradictions}</span>
            </h3>
            <div className="mt-3">
              <ContradictionsList items={game.contradictions} idPrefix={`audit-${game.id}`} accent={game.accent} />
            </div>
          </>
        )}

        {game.defects.length > 0 && (
          <>
            <h3 className="mt-9 border-t border-line pt-5 text-[17px] font-semibold text-ivory">
              Game8 errors <span className="ml-1 font-mono text-[11px] font-normal text-faint">{game.counts.defects}</span>
            </h3>
            <div className="mt-3">
              <DefectsList items={game.defects} accent={game.accent} />
            </div>
          </>
        )}

        <div className="mt-9 grid gap-8 lg:grid-cols-2">
          <div>
            <h3 className="text-[15px] font-semibold text-ivory">
              Game8 sources <span className="ml-1 font-mono text-[11px] font-normal text-faint">{primary.length}</span>
            </h3>
            <SourceList sources={primary} />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-ivory">
              Other sources <span className="ml-1 font-mono text-[11px] font-normal text-faint">{secondary.length}</span>
            </h3>
            <SourceList sources={secondary} />
          </div>
        </div>

        {game.unknowns.length > 0 && (
          <div className="mt-9 max-w-[88ch]">
            <h3 className="text-[15px] font-semibold text-ivory">Still unresolved</h3>
            <ul className="mt-2.5 list-disc space-y-2 pl-5 text-[12.5px] leading-relaxed text-mist">
              {game.unknowns.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        <p className="mt-8 text-[11.5px] text-faint">
          {total} audit {total === 1 ? 'note' : 'notes'} for {game.world}
        </p>
      </div>
    </section>
  );
}

export function SourcesPage() {
  const { data, loading, error, reload } = useJson<AuditData>('data/sources.json');

  if (!data) {
    return error ? <DataError message={error} onRetry={reload} /> : <DataLoading label="Sources" />;
  }

  const summary = [
    { label: 'Guide conflicts', value: data.totals.contradictions },
    { label: 'Game8 errors', value: data.totals.defects },
    { label: 'Audit notes', value: data.totals.notes },
    { label: 'Linked sources', value: data.totals.sources },
  ];

  return (
    <>
      <section className="border-b border-line">
        <div className="mx-auto max-w-[1360px] px-4 pb-8 pt-8 sm:px-6 lg:px-10 lg:pb-10 lg:pt-10">
          <h1 className="max-w-[22ch] text-[clamp(2rem,4vw,2.9rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-ivory">
            Sources and conflicts
          </h1>
          <p className="mt-3 max-w-[74ch] text-[14.5px] leading-relaxed text-mist">
            Every map image and pin comes from Game8. Quests, hunts and rewards were checked against other guides. This
            page lists each source, each conflict and each Game8 error.
          </p>

          <dl className="mt-7 grid max-w-[840px] grid-cols-2 gap-x-8 gap-y-4 border-t border-line pt-5 sm:grid-cols-4">
            {summary.map((item) => (
              <div key={item.label}>
                <dt className="text-[12px] text-faint">{item.label}</dt>
                <dd className="mt-1 text-[24px] font-semibold leading-none tracking-[-0.01em] text-ivory tabular">
                  {formatNumber(item.value)}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="text-[12px] text-faint">Jump to</span>
            {data.games.map((game) => (
              <button
                key={game.id}
                type="button"
                onClick={() => scrollToId(`audit-${game.id}`)}
                className="inline-flex items-center gap-2 text-[13px] text-mist transition-colors hover:text-ivory"
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: game.accent }} aria-hidden="true" />
                {game.title}
                <span className="font-mono text-[11px] text-faint tabular">
                  {game.counts.contradictions}
                  {game.counts.defects > 0 ? ` + ${game.counts.defects}` : ''}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-panel/40">
        <div className="mx-auto grid max-w-[1360px] gap-6 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:px-10 lg:py-12">
          <div className="lg:col-span-4">
            <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-ivory">
              How conflicts are handled
            </h2>
          </div>
          <div className="space-y-3.5 lg:col-span-8">
            <p className="max-w-[80ch] text-[13.5px] leading-relaxed text-mist">
              Game8 is the base for all three games because it is the only source that gives pin coordinates for every
              map. Other guides were used to check quests, hunts and rewards. Each game section lists what each source
              covered.
            </p>
            <ContradictionPolicy />
            <p className="max-w-[80ch] text-[13.5px] leading-relaxed text-mist">
              No datamined or first-party data was used. Some guide sites may copy each other, so agreement between them
              is not always independent. Those cases, and anything still open, are listed under &ldquo;Still
              unresolved&rdquo; for each game.
            </p>
          </div>
        </div>
      </section>

      {data.games.map((game) => (
        <AuditSection key={game.id} game={game} />
      ))}

      <section className="border-t border-line bg-abyss">
        <div className="mx-auto grid max-w-[1360px] gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:px-10 lg:py-12">
          <div className="lg:col-span-5">
            <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-ivory">Credits</h2>
            <p className="mt-3 max-w-[56ch] text-[13.5px] leading-relaxed text-mist">
              Map images, pin coordinates and the base quest and hunt lists come from{' '}
              <a href="https://game8.co" target="_blank" rel="noreferrer" className="link-brass">
                Game8
              </a>{' '}
              and its contributors. This is an unofficial fan reference, not affiliated with Game8, Nintendo,
              Intelligent Systems or Square Enix.
            </p>
          </div>
          <div className="lg:col-span-7">
            <dl className="divide-y divide-line border-y border-line">
              <div className="grid gap-1.5 py-4 sm:grid-cols-[150px_1fr] sm:gap-6">
                <dt className="text-[12px] font-semibold text-faint">Map images</dt>
                <dd className="text-[13px] leading-relaxed text-mist">
                  Seven maps downloaded from Game8&rsquo;s interactive maps. Pin positions use Game8&rsquo;s 256-unit
                  coordinate system, mapped to Leaflet CRS.Simple bounds{' '}
                  <code className="font-mono text-[11.5px] text-brass/90">[[0, 0], [187.5, 187.5]]</code>.
                </dd>
              </div>
              <div className="grid gap-1.5 py-4 sm:grid-cols-[150px_1fr] sm:gap-6">
                <dt className="text-[12px] font-semibold text-faint">Quest and hunt data</dt>
                <dd className="text-[13px] leading-relaxed text-mist">
                  Game8 list pages and individual pages, checked against the other sources named in each section. When
                  a reward or condition comes from another source, the record says so.
                </dd>
              </div>
              <div className="grid gap-1.5 py-4 sm:grid-cols-[150px_1fr] sm:gap-6">
                <dt className="text-[12px] font-semibold text-faint">Last compiled</dt>
                <dd className="text-[13px] leading-relaxed text-mist">
                  23 December 2026. Game8 pages change. If a value looks stale, open the linked source before you trust
                  it.
                </dd>
              </div>
              <div className="grid gap-1.5 py-4 sm:grid-cols-[150px_1fr] sm:gap-6">
                <dt className="text-[12px] font-semibold text-faint">Your progress</dt>
                <dd className="text-[13px] leading-relaxed text-mist">
                  The atlas tries to save ticks in this browser under{' '}
                  <code className="font-mono text-[11.5px] text-brass/90">game-maps:progress:v1</code>. Export a copy
                  from Progress before you clear site data.
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {loading && (
        <p className="sr-only" role="status">
          Refreshing data
        </p>
      )}
    </>
  );
}
