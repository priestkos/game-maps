import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import manifestJson from '../data/manifest.json';
import type { GameSummary, Manifest } from '../types';
import { useProgress } from '../context/ProgressContext';
import { formatNumber, assetUrl } from '../lib/map';
import { ArrowRightIcon, ArrowUpRightIcon } from '../components/icons';
import { CompassRose, GameMark } from '../components/Brand';
import { Meter } from '../components/ui';
import { ProgressDialog } from '../components/ProgressDialog';

const manifest = manifestJson as Manifest;

const thumbFilter = (game: GameSummary): string =>
  game.id === 'ff16' ? 'brightness(2.05) contrast(1.04) saturate(1.1) sepia(0.12)' : 'saturate(0.9)';

function WorldCard({ game }: { game: GameSummary }) {
  const { counts } = useProgress();
  const done = counts(game.id);
  const tracked = game.counts.pins + game.counts.quests + game.counts.hunts;
  const doneTotal = done.pins + done.quests + done.hunts;

  const progressRows: { label: string; done: number; total: number }[] = [
    { label: 'Pins', done: done.pins, total: game.counts.pins },
    ...(game.counts.hunts > 0 ? [{ label: 'Hunts', done: done.hunts, total: game.counts.hunts }] : []),
    {
      label: game.id === 'fefw' ? 'Requests' : game.id === 'ff16' ? 'Side quests' : 'Quests',
      done: done.quests,
      total: game.counts.quests,
    },
  ];

  return (
    <article className="world-card" style={{ '--accent': game.accent } as CSSProperties}>
      <Link to={game.route} className="flex h-full flex-col">
        <div className="relative aspect-[4/3] overflow-hidden border-b border-line bg-abyss">
          <img
            src={assetUrl(game.thumb)}
            alt={`${game.world} map plate`}
            className="world-thumb absolute inset-0 h-full w-full object-cover"
            style={{ filter: thumbFilter(game) }}
            loading="lazy"
            width={1000}
            height={1000}
          />
          <div className="absolute inset-0 bg-obsidian/10" aria-hidden="true" />
          <div
            className="absolute left-0 top-0 border-b border-r border-line bg-obsidian/92 px-3 py-2 font-mono text-[10.5px] uppercase tracking-[0.16em]"
            style={{ color: game.accent }}
          >
            Plate {game.plate}
          </div>
          <div className="absolute right-0 top-0 border-b border-l border-line bg-obsidian/92 px-3 py-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-mist tabular">
            {formatNumber(game.counts.pins)} pins
          </div>
          <div className="absolute inset-x-0 bottom-0 h-px" style={{ backgroundColor: game.accent }} aria-hidden="true" />
        </div>

        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span style={{ color: game.accent }}>
              <GameMark game={game.id} className="h-6 w-6" />
            </span>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-faint">
              {game.series} · {game.world}
            </p>
          </div>

          <h3 className="mt-3 font-display text-[22px] leading-[1.16] text-ivory">{game.title}</h3>
          <p className="mt-2.5 text-[13px] leading-relaxed text-mist">{game.blurb}</p>

          <div className="mt-6">
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">Your progress</span>
              <span className="font-mono text-[11px] text-brasslight tabular">
                {formatNumber(doneTotal)} / {formatNumber(tracked)}
              </span>
            </div>
            <Meter
              value={doneTotal}
              total={tracked}
              color={game.accent}
              label={`${game.shortTitle} progress`}
              className="mt-2"
            />
            <dl className="mt-3.5 space-y-1.5 font-mono text-[11px] text-mist tabular">
              {progressRows.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-4">
                  <dt>{row.label}</dt>
                  <dd>
                    <span className={row.done > 0 ? 'text-ivory' : 'text-mist'}>{formatNumber(row.done)}</span>
                    <span className="text-faint"> / {formatNumber(row.total)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-auto flex items-center justify-between gap-4 border-t border-line pt-5">
            <span className="text-[11.5px] leading-snug text-faint">{game.facts.join(' · ')}</span>
            <span className="inline-flex shrink-0 items-center gap-2 text-[12.5px] font-medium" style={{ color: game.accent }}>
              Open map
              <ArrowRightIcon className="h-4 w-4" />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}

export function LandingPage() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { totalDone } = useProgress();
  const featured = manifest.games[0];
  const highlightPin = manifest.heroPins.find((pin) => pin.highlight);

  const heroStats = [
    { label: 'Map pins', value: formatNumber(manifest.totals.pins) },
    { label: 'Quests & requests', value: formatNumber(manifest.totals.quests) },
    { label: 'Notorious Marks', value: formatNumber(manifest.totals.hunts) },
    { label: 'Recorded disputes', value: formatNumber(manifest.totals.contradictions) },
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="cartographic-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-40 -left-32 hidden text-brass/[0.07] lg:block" aria-hidden="true">
          <CompassRose className="h-[520px] w-[520px]" />
        </div>

        <div className="relative mx-auto max-w-[1600px] px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:px-10 lg:pb-24 lg:pt-20">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-10">
            <div className="lg:col-span-7 xl:col-span-6">
              <p className="kicker flex items-center gap-3">
                <span className="h-px w-8 bg-brass/60" aria-hidden="true" />
                An unofficial companion atlas
              </p>
              <h1 className="mt-5 font-display text-[clamp(2.8rem,6.4vw,5.6rem)] leading-[0.98] text-ivory">
                Three worlds,
                <br />
                charted.
              </h1>
              <p className="mt-6 max-w-[54ch] text-[15px] leading-relaxed text-mist sm:text-[16px]">
                Game8&rsquo;s maps and quest data for three RPGs, rebuilt as one working atlas: interactive pins, side-quest
                ledgers, a hunt board synced to the map, and every disagreement between guides written in the margin.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => document.getElementById('atlas')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                >
                  Open the atlas
                  <ArrowRightIcon className="h-4 w-4" />
                </button>
                <Link to="/sources" className="btn btn-outline">
                  Read the margin notes
                  <ArrowUpRightIcon className="h-4 w-4" />
                </Link>
              </div>

              <dl className="mt-10 grid max-w-[600px] grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
                {heroStats.map((stat) => (
                  <div key={stat.label} className="bg-obsidian/80 px-4 py-3.5">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">{stat.label}</dt>
                    <dd className="mt-1.5 font-display text-[24px] leading-none text-ivory tabular">{stat.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 font-mono text-[11px] text-faint">
                <span className="text-brasslight">{formatNumber(totalDone)}</span> of {formatNumber(manifest.totals.tracked)}{' '}
                tracked records marked in this browser
              </p>
            </div>

            <div className="lg:col-span-5 lg:col-start-8">
              <figure className="relative mx-auto w-full max-w-[520px] border border-brass/30 bg-panel p-3">
                <div className="flex items-center justify-between gap-3 pb-2.5 font-mono text-[10.5px] uppercase tracking-[0.16em]">
                  <span className="text-brass">Plate I · {featured.world}</span>
                  <span className="text-faint">
                    {manifest.heroArea.title} route · {manifest.heroArea.pins} pins
                  </span>
                </div>
                <div className="relative aspect-square overflow-hidden border border-line bg-abyss">
                  <img
                    src={assetUrl(featured.thumb)}
                    alt="The Cai route map of Dagda, with pins at the Temple of the Diadem and neighbouring landmarks"
                    className="h-full w-full object-cover saturate-[0.94]"
                    width={1000}
                    height={1000}
                  />
                  {manifest.heroPins.map((pin) =>
                    pin.highlight ? (
                      <span
                        key={pin.title}
                        className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
                        style={{ left: `${pin.left}%`, top: `${pin.top}%` }}
                      >
                        <span className="block h-3 w-3 rounded-full border-2 border-ivory bg-brass shadow-[0_0_0_2px_rgba(9,12,17,0.75)]" />
                      </span>
                    ) : (
                      <span
                        key={pin.title}
                        className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ivory/90 bg-obsidian/80"
                        style={{ left: `${pin.left}%`, top: `${pin.top}%` }}
                        aria-hidden="true"
                      />
                    ),
                  )}
                  {highlightPin && (
                    <span
                      className="pointer-events-none absolute z-20 whitespace-nowrap border border-brass/40 bg-obsidian/92 px-2 py-1 font-mono text-[10px] tracking-wide text-brasslight"
                      style={{
                        left: `${highlightPin.left}%`,
                        top: `${highlightPin.top}%`,
                        transform: 'translate(-50%, 15px)',
                      }}
                    >
                      Temple of the Diadem
                    </span>
                  )}
                  <span className="pointer-events-none absolute inset-0 border border-black/25" aria-hidden="true" />
                </div>
                <figcaption className="mt-3 flex items-start justify-between gap-5">
                  <p className="max-w-[40ch] text-[12px] leading-snug text-mist">
                    {manifest.heroPins.length} real pins from the Dagda plate. The bright mark is the Temple of the Diadem,
                    at <span className="font-mono text-[11px] text-brass/90">{highlightPin?.raw}</span>.
                  </p>
                  <CompassRose className="mt-0.5 h-9 w-9 shrink-0 text-brass/70" />
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      <section id="atlas" className="scroll-mt-20 border-b border-line">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="kicker">The atlas</p>
              <h2 className="mt-3 font-display text-[clamp(2rem,3.6vw,2.9rem)] leading-[1.05] text-ivory">Choose a world.</h2>
            </div>
            <div className="max-w-[420px] md:text-right">
              <p className="text-[13px] leading-relaxed text-mist">
                Three games, three maps and one progress ledger. Every tick stays in this browser.
              </p>
              <button type="button" className="btn btn-outline btn-sm mt-3" onClick={() => setDialogOpen(true)}>
                Export, import or reset progress
              </button>
            </div>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {manifest.games.map((game) => (
              <WorldCard key={game.id} game={game} />
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-panel/45">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <p className="kicker">The margin notes</p>
              <h2 className="mt-3 font-display text-[clamp(2rem,3.6vw,2.9rem)] leading-[1.06] text-ivory">
                What the guides
                <br />
                disagree about.
              </h2>
              <p className="mt-4 max-w-[58ch] text-[14px] leading-relaxed text-mist">
                Game8 is the base for every plate and pin. Where a secondary source tells a different story, both
                readings are set side by side with a link to the source. Nothing is silently resolved, and Game8&rsquo;s
                own data defects are listed too.
              </p>
              <Link to="/sources" className="btn btn-outline mt-7">
                Open sources &amp; contradictions
                <ArrowUpRightIcon className="h-4 w-4" />
              </Link>
            </div>

            <div className="lg:col-span-5 lg:col-start-8">
              <dl className="divide-y divide-line border border-line bg-obsidian">
                <div className="grid grid-cols-[92px_1fr] items-center gap-4 px-5 py-4">
                  <dd className="font-display text-[40px] leading-none text-brass tabular">
                    {formatNumber(manifest.totals.contradictions)}
                  </dd>
                  <div>
                    <dt className="text-[13px] text-ivory">cross-source disagreements</dt>
                    <p className="mt-1 font-mono text-[11px] text-faint">
                      FFXVI {manifest.games[2].counts.contradictions} · Fortune&rsquo;s Weave{' '}
                      {manifest.games[0].counts.contradictions} · Resonance {manifest.games[1].counts.contradictions}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-[92px_1fr] items-center gap-4 px-5 py-4">
                  <dd className="font-display text-[40px] leading-none text-ivory tabular">
                    {formatNumber(manifest.totals.defects)}
                  </dd>
                  <div>
                    <dt className="text-[13px] text-ivory">Game8 data defects, flagged</dt>
                    <p className="mt-1 font-mono text-[11px] text-faint">Mislabelled route columns and misplaced dates</p>
                  </div>
                </div>
                <div className="grid grid-cols-[92px_1fr] items-center gap-4 px-5 py-4">
                  <dd className="font-display text-[40px] leading-none text-ivory tabular">
                    {formatNumber(manifest.totals.sources)}
                  </dd>
                  <div>
                    <dt className="text-[13px] text-ivory">linked sources behind the audit</dt>
                    <p className="mt-1 font-mono text-[11px] text-faint">Game8 lists and pages, plus secondary guides and wikis</p>
                  </div>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <ProgressDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </>
  );
}
