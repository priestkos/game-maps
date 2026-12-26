import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import manifestJson from '../data/manifest.json';
import type { GameSummary, Manifest } from '../types';
import { useProgress } from '../context/ProgressContext';
import { formatNumber, assetUrl } from '../lib/map';
import { GameMark } from '../components/Brand';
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

  return (
    <article className="world-card" style={{ '--accent': game.accent } as CSSProperties}>
      <Link to={game.route} className="flex h-full flex-col">
        <div className="relative aspect-[16/10] overflow-hidden border-b border-line bg-abyss">
          <img
            src={assetUrl(game.thumb)}
            alt={`${game.world} map`}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ filter: thumbFilter(game) }}
            loading="lazy"
            width={1000}
            height={1000}
          />
        </div>

        <div className="flex flex-1 flex-col p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <span style={{ color: game.accent }}>
              <GameMark game={game.id} className="h-4 w-4" />
            </span>
            <p className="text-[12px] text-faint">
              {game.series} · {game.world}
            </p>
          </div>

          <h3 className="mt-2 text-[19px] font-semibold leading-tight tracking-[-0.01em] text-ivory">{game.title}</h3>
          <p className="mt-2 text-[13px] leading-relaxed text-mist">{game.blurb}</p>
          <p className="mt-3 text-[12px] text-faint">{game.facts.join(' · ')}</p>

          <div className="mt-auto pt-5">
            <div className="flex items-baseline justify-between gap-4 text-[12px]">
              <span className="text-mist">Progress</span>
              <span className="font-mono text-[12px] text-ivory tabular">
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
            <span className="mt-4 inline-flex text-[13px] font-medium" style={{ color: game.accent }}>
              Open map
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

  const heroStats = [
    { label: 'Map pins', value: formatNumber(manifest.totals.pins) },
    { label: 'Quests and requests', value: formatNumber(manifest.totals.quests) },
    { label: 'Notorious Marks', value: formatNumber(manifest.totals.hunts) },
    { label: 'Guide conflicts', value: formatNumber(manifest.totals.contradictions) },
  ];

  return (
    <>
      <section className="border-b border-line">
        <div className="mx-auto max-w-[1600px] px-4 pb-10 pt-10 sm:px-6 sm:pt-14 lg:px-10 lg:pb-12 lg:pt-16">
          <div className="max-w-[760px]">
            <h1 className="text-[clamp(2.1rem,4.6vw,3.4rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-ivory">
              Maps for three games.
            </h1>
            <p className="mt-4 max-w-[62ch] text-[15px] leading-relaxed text-mist sm:text-[16px]">
              Every pin, quest and hunt for Fire Emblem: Fortune&rsquo;s Weave, Final Fantasy Resonance and Final
              Fantasy XVI, in one place.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => document.getElementById('atlas')?.scrollIntoView({ block: 'start' })}
              >
                Pick a game
              </button>
              <Link to="/sources" className="btn btn-outline">
                Sources and conflicts
              </Link>
            </div>
          </div>

          <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-5 border-t border-line pt-6 sm:grid-cols-4">
            {heroStats.map((stat) => (
              <div key={stat.label}>
                <dt className="text-[12px] text-faint">{stat.label}</dt>
                <dd className="mt-1 text-[24px] font-semibold leading-none tracking-[-0.01em] text-ivory tabular">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[12px] text-faint">
            <span className="text-brasslight">{formatNumber(totalDone)}</span> of {formatNumber(manifest.totals.tracked)}{' '}
            marked in this browser.
          </p>
        </div>
      </section>

      <section id="atlas" className="scroll-mt-20 border-b border-line">
        <div className="mx-auto max-w-[1600px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ivory">Pick a game</h2>
              <p className="mt-2 max-w-[58ch] text-[13.5px] leading-relaxed text-mist">
                Three games and one progress list. Your marks are saved in this browser.
              </p>
            </div>
            <button type="button" className="btn btn-outline btn-sm self-start md:self-auto" onClick={() => setDialogOpen(true)}>
              Export, import or reset progress
            </button>
          </div>

          <div className="mt-7 grid gap-5 lg:grid-cols-3">
            {manifest.games.map((game) => (
              <WorldCard key={game.id} game={game} />
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-panel/40">
        <div className="mx-auto max-w-[1600px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <h2 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ivory">
                Where guides disagree
              </h2>
              <p className="mt-3 max-w-[66ch] text-[13.5px] leading-relaxed text-mist">
                Game8 is the base for every map and pin. If another guide gives a different answer, both stay on the
                site with a link to the source. Game8&rsquo;s own errors are listed too.
              </p>
              <Link to="/sources" className="btn btn-outline mt-5">
                See sources and conflicts
              </Link>
            </div>

            <div className="lg:col-span-5">
              <dl className="grid grid-cols-3 gap-5 border-t border-line pt-5">
                <div>
                  <dd className="text-[24px] font-semibold leading-none text-ivory tabular">
                    {formatNumber(manifest.totals.contradictions)}
                  </dd>
                  <dt className="mt-1.5 text-[12px] text-faint">guide conflicts</dt>
                </div>
                <div>
                  <dd className="text-[24px] font-semibold leading-none text-ivory tabular">
                    {formatNumber(manifest.totals.defects)}
                  </dd>
                  <dt className="mt-1.5 text-[12px] text-faint">Game8 errors</dt>
                </div>
                <div>
                  <dd className="text-[24px] font-semibold leading-none text-ivory tabular">
                    {formatNumber(manifest.totals.sources)}
                  </dd>
                  <dt className="mt-1.5 text-[12px] text-faint">linked sources</dt>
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
