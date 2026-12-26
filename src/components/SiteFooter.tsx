import { Link } from 'react-router-dom';
import { CompassRose } from './Brand';

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-abyss">
      <div className="mx-auto max-w-[1600px] px-4 py-10 sm:px-6 lg:px-10">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Link to="/" className="inline-flex items-center gap-2.5 text-brass">
              <CompassRose className="h-6 w-6" />
              <span className="text-[14px] font-semibold tracking-tight text-ivory">Game Maps</span>
            </Link>
            <p className="mt-4 max-w-[62ch] text-[13px] leading-relaxed text-mist">
              An unofficial reference for Fire Emblem: Fortune&rsquo;s Weave, Final Fantasy Resonance and Final Fantasy
              XVI. Not affiliated with Nintendo, Intelligent Systems or Square Enix.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:col-span-6">
            <div>
              <p className="text-[13px] font-semibold text-ivory">Games</p>
              <ul className="mt-2.5 space-y-1.5 text-[13px] text-mist">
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
                    Sources and conflicts
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-[13px] font-semibold text-ivory">Data</p>
              <p className="mt-2.5 text-[13px] leading-relaxed text-mist">
                Maps and pin positions come from{' '}
                <a href="https://game8.co" target="_blank" rel="noreferrer" className="link-brass">
                  Game8
                </a>
                . Quest and hunt data is checked against the sources listed on the{' '}
                <Link to="/sources" className="link-brass">
                  sources page
                </Link>
                . Conflicts stay visible.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-1 border-t border-line pt-4 text-[11.5px] text-faint sm:flex-row sm:items-center sm:justify-between">
          <p>Data compiled 23 December 2026.</p>
          <p>Progress is saved in this browser. Use Progress to export or reset it.</p>
        </div>
      </div>
    </footer>
  );
}
