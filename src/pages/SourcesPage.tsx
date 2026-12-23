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
                <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.1em] text-faint">bundled</span>
              </span>
            )}
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">{source.type}</span>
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
  return (
    <section id={`audit-${game.id}`} className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-[1360px] px-4 py-12 sm:px-6 lg:px-10 lg:py-16">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-3" style={{ color: game.accent }}>
              <GameMark game={game.id} className="h-7 w-7" />
              <p className="font-mono text-[11px] uppercase tracking-[0.16em]">
                Audit · {game.world} · compiled {game.compiledAt}
              </p>
            </div>
            <h2 className="mt-3 font-display text-[clamp(1.9rem,3.4vw,2.7rem)] leading-[1.08] text-ivory">{game.title}</h2>
            <p className="mt-4 max-w-[74ch] text-[13.5px] leading-relaxed text-mist">{game.method}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="border border-line px-3 py-2 font-mono text-[11px] text-mist tabular">
              {game.counts.contradictions} disagreements
            </span>
            {game.counts.defects > 0 && (
              <span className="border border-line px-3 py-2 font-mono text-[11px] text-mist tabular">
                {game.counts.defects} Game8 defects
              </span>
            )}
            <Link to={`/${game.id}`} className="btn btn-outline btn-sm">
              Open {game.id === 'fefw' ? 'the ledger' : game.id === 'ffr' ? 'the map' : 'Valisthea'}
            </Link>
          </div>
        </div>

        {game.contradictions.length > 0 && (
          <>
            <h3 className="mt-12 border-b border-brass/25 pb-3 font-display text-[20px] text-ivory">
              Cross-source disagreements <span className="ml-1 font-mono text-[11px] text-faint">{game.counts.contradictions}</span>
            </h3>
            <ContradictionsList items={game.contradictions} idPrefix={`audit-${game.id}`} accent={game.accent} />
          </>
        )}

        {game.defects.length > 0 && (
          <>
            <h3 className="mt-12 border-b border-brass/25 pb-3 font-display text-[20px] text-ivory">
              Game8 data defects <span className="ml-1 font-mono text-[11px] text-faint">{game.counts.defects}</span>
            </h3>
            <DefectsList items={game.defects} accent={game.accent} />
          </>
        )}

        <div className="mt-12 grid gap-10 lg:grid-cols-2">
          <div>
            <h3 className="font-display text-[19px] text-ivory">
              Game8 primary material <span className="ml-1 font-mono text-[11px] text-faint">{primary.length}</span>
            </h3>
            <SourceList sources={primary} />
          </div>
          <div>
            <h3 className="font-display text-[19px] text-ivory">
              Secondary sources checked <span className="ml-1 font-mono text-[11px] text-faint">{secondary.length}</span>
            </h3>
            <SourceList sources={secondary} />
          </div>
        </div>

        {game.unknowns.length > 0 && (
          <div className="mt-12 max-w-[88ch]">
            <h3 className="font-display text-[19px] text-ivory">Still unresolved</h3>
            <ul className="mt-3 space-y-2.5 border-l border-linestrong pl-4 text-[12.5px] leading-relaxed text-mist">
              {game.unknowns.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        <p className="mt-10 font-mono text-[10.5px] uppercase tracking-[0.12em] text-faint">
          {total} audit {total === 1 ? 'note' : 'notes'} for {game.world}
        </p>
      </div>
    </section>
  );
}

export function SourcesPage() {
  const { data, loading, error, reload } = useJson<AuditData>('data/sources.json');

  if (!data) {
    return error ? <DataError message={error} onRetry={reload} /> : <DataLoading label="The audit · sources" />;
  }

  const summary = [
    { label: 'Cross-source disagreements', value: data.totals.contradictions },
    { label: 'Game8 data defects', value: data.totals.defects },
    { label: 'Audit notes in total', value: data.totals.notes },
    { label: 'Linked sources', value: data.totals.sources },
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="cartographic-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto max-w-[1360px] px-4 pb-10 pt-10 sm:px-6 lg:px-10 lg:pb-14 lg:pt-14">
          <p className="kicker">The audit</p>
          <h1 className="mt-4 max-w-[18ch] font-display text-[clamp(2.4rem,5vw,4.2rem)] leading-[1.02] text-ivory">
            Sources &amp; contradictions
          </h1>
          <p className="mt-5 max-w-[72ch] text-[15px] leading-relaxed text-mist sm:text-[16px]">
            Every map plate and pin comes from Game8. Every quest, hunt and reward was then checked against other
            guides. This page is the paper trail: what each source claims, where they disagree, and what the atlas
            decided to keep.
          </p>

          <dl className="mt-9 grid max-w-[860px] grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
            {summary.map((item) => (
              <div key={item.label} className="bg-obsidian/85 px-4 py-3.5">
                <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">{item.label}</dt>
                <dd className="mt-1.5 font-display text-[28px] leading-none text-ivory tabular">
                  {formatNumber(item.value)}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">Jump to</span>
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
        <div className="mx-auto grid max-w-[1360px] gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-10 lg:py-14">
          <div className="lg:col-span-4">
            <p className="kicker">The rule</p>
            <h2 className="mt-2.5 font-display text-[clamp(1.7rem,2.6vw,2.2rem)] leading-[1.1] text-ivory">
              One base. Every conflict shown.
            </h2>
          </div>
          <div className="space-y-4 lg:col-span-8">
            <p className="max-w-[78ch] text-[13.5px] leading-relaxed text-mist">
              Game8 is the base layer for all three worlds because it is the only source that publishes pin coordinates
              for every map. Secondary sources were then used to check quests, hunts and rewards; the lists under each
              game name what each one covered.
            </p>
            <ContradictionPolicy />
            <p className="max-w-[78ch] text-[13.5px] leading-relaxed text-mist">
              No datamined or first-party data was used. Some guide sites may share a common origin, so agreement among
              them is not always independent; those cases, and anything that could not be settled, are listed under
              &ldquo;Still unresolved&rdquo; for each world.
            </p>
          </div>
        </div>
      </section>

      {data.games.map((game) => (
        <AuditSection key={game.id} game={game} />
      ))}

      <section className="border-t border-line bg-abyss">
        <div className="mx-auto grid max-w-[1360px] gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-10 lg:py-16">
          <div className="lg:col-span-5">
            <p className="kicker">Attribution</p>
            <h2 className="mt-3 font-display text-[clamp(1.9rem,3.2vw,2.6rem)] leading-[1.06] text-ivory">
              Whose work this is.
            </h2>
            <p className="mt-4 max-w-[52ch] text-[13.5px] leading-relaxed text-mist">
              Map plates, pin coordinates and the base quest and hunt lists are the work of{' '}
              <a href="https://game8.co" target="_blank" rel="noreferrer" className="link-brass">
                Game8
              </a>{' '}
              and its contributors. This atlas is an unofficial fan reference and is not affiliated with Game8, Nintendo,
              Intelligent Systems or Square Enix.
            </p>
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <dl className="divide-y divide-line border-y border-line">
              <div className="grid gap-2 py-4 sm:grid-cols-[170px_1fr] sm:gap-6">
                <dt className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-faint">Map imagery</dt>
                <dd className="text-[13px] leading-relaxed text-mist">
                  Seven plates downloaded from Game8&rsquo;s interactive maps. Pin positions are plotted with Game8&rsquo;s
                  own coordinate system: a 256-unit square mapped to Leaflet CRS.Simple bounds{' '}
                  <code className="font-mono text-[11.5px] text-brass/90">[[0, 0], [187.5, 187.5]]</code>.
                </dd>
              </div>
              <div className="grid gap-2 py-4 sm:grid-cols-[170px_1fr] sm:gap-6">
                <dt className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-faint">Quest &amp; hunt data</dt>
                <dd className="text-[13px] leading-relaxed text-mist">
                  Game8 list pages and individual pages, cross-checked against the secondary sources named in each
                  audit section. Where a reward or condition is taken from a secondary source, the record says so.
                </dd>
              </div>
              <div className="grid gap-2 py-4 sm:grid-cols-[170px_1fr] sm:gap-6">
                <dt className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-faint">Last compiled</dt>
                <dd className="text-[13px] leading-relaxed text-mist">
                  23 December 2026. Game8 pages change; if a value looks stale, check the linked source before trusting
                  it.
                </dd>
              </div>
              <div className="grid gap-2 py-4 sm:grid-cols-[170px_1fr] sm:gap-6">
                <dt className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-faint">Your progress</dt>
                <dd className="text-[13px] leading-relaxed text-mist">
                  Ticks stay in this browser under <code className="font-mono text-[11.5px] text-brass/90">game-maps:progress:v1</code>.
                  Export a JSON copy from the Progress button before clearing site data.
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {loading && (
        <p className="sr-only" role="status">
          Refreshing audit data
        </p>
      )}
    </>
  );
}
