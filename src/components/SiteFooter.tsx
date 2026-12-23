import { Link } from 'react-router-dom';
import { CompassRose } from './Brand';

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-abyss">
      <div className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Link to="/" className="inline-flex items-center gap-3 text-brass">
              <CompassRose className="h-7 w-7" />
              <span className="font-display text-[13px] font-semibold tracking-[0.18em] text-ivory">GAME MAPS</span>
            </Link>
            <p className="mt-5 max-w-[46ch] font-display text-[clamp(1.9rem,3.4vw,2.75rem)] leading-[1.08] text-ivory">
              Three worlds, kept in the margin.
            </p>
            <p className="mt-4 max-w-[56ch] text-[13px] leading-relaxed text-mist">
              An unofficial companion atlas for Fire Emblem: Fortune&rsquo;s Weave, Final Fantasy Resonance and Final
              Fantasy XVI. Built for personal reference, with no affiliation to Nintendo, Intelligent Systems or
              Square Enix.
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:col-span-5">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-brass">The atlas</p>
              <ul className="mt-4 space-y-2 text-[13px] text-mist">
                <li>
                  <Link to="/fefw" className="transition-colors hover:text-ivory">
                    Fortune&rsquo;s Weave
                  </Link>
                </li>
                <li>
                  <Link to="/ffr" className="transition-colors hover:text-ivory">
                    Final Fantasy Resonance
                  </Link>
                </li>
                <li>
                  <Link to="/ff16" className="transition-colors hover:text-ivory">
                    Final Fantasy XVI
                  </Link>
                </li>
                <li>
                  <Link to="/sources" className="transition-colors hover:text-ivory">
                    Sources &amp; contradictions
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-brass">Attribution</p>
              <p className="mt-4 text-[13px] leading-relaxed text-mist">
                Map plates and pin coordinates come from{' '}
                <a href="https://game8.co" target="_blank" rel="noreferrer" className="link-brass">
                  Game8
                </a>
                . Quest and hunt data are cross-checked against the secondary sources named on each record. Disagreements
                are recorded on the{' '}
                <Link to="/sources" className="link-brass">
                  audit page
                </Link>
                , not hidden.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-line pt-5 font-mono text-[11px] text-faint sm:flex-row sm:items-center sm:justify-between">
          <p>Data compiled 23 December 2026 · Game8 map coordinates in a 256-unit square</p>
          <p>Progress stays in this browser · Export any time from the header</p>
        </div>
      </div>
    </footer>
  );
}
