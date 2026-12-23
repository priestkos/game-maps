import type { Contradiction, Game8Defect } from '../types';
import { ArrowUpRightIcon } from './icons';

const hostLabel = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

const severityClass = (severity?: string) => {
  if (severity === 'high') return 'border-[#7a4035] text-[#e19685]';
  if (severity === 'medium') return 'border-brass/45 text-brass';
  return 'border-linestrong text-mist';
};

export function ContradictionsList({
  items,
  idPrefix,
  accent,
}: {
  items: Contradiction[];
  idPrefix: string;
  accent: string;
}) {
  return (
    <div className="border-t border-line">
      {items.map((item) => (
        <article
          key={item.id}
          id={`${idPrefix}-${item.id}`}
          className="grid scroll-mt-24 gap-x-8 gap-y-5 border-b border-line py-7 lg:grid-cols-12"
        >
          <div className="lg:col-span-3">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em]">
              <span style={{ color: accent }}>{item.id}</span>
              {item.severity && (
                <span className={`border px-1.5 py-0.5 text-[10px] ${severityClass(item.severity)}`}>{item.severity}</span>
              )}
            </div>
            <h3 className="mt-2.5 font-display text-[17px] leading-snug text-ivory">{item.topic}</h3>
            {item.quest && <p className="mt-2 text-[12px] text-faint">Quest · {item.quest}</p>}
            {item.confidence && (
              <p className="mt-3 text-[12px] leading-snug text-mist">
                <span className="text-faint">Confidence:</span> {item.confidence}
              </p>
            )}
          </div>

          <div className="lg:col-span-9">
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              <div className="border-l border-brass/35 pl-4">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-brass">Game8 says</p>
                <p className="mt-2 text-[13px] leading-relaxed text-ivory/95">{item.game8Says}</p>
              </div>
              <div className="border-l border-linestrong pl-4">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-mist">
                  {item.otherSourceName || hostLabel(item.otherSourceUrl)} says
                </p>
                <p className="mt-2 text-[13px] leading-relaxed text-ivory/95">{item.otherSourceSays}</p>
                <a
                  href={item.otherSourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="link-brass mt-2.5 inline-flex items-center gap-1.5 text-[12px]"
                >
                  {item.otherSourceName || hostLabel(item.otherSourceUrl)}
                  <ArrowUpRightIcon className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {item.notes && (
              <p className="mt-4 max-w-[92ch] text-[12.5px] leading-relaxed text-mist">
                <span className="text-faint">Note · </span>
                {item.notes}
              </p>
            )}
            {item.assessment && item.assessment !== item.notes && (
              <p className="mt-2 max-w-[92ch] text-[12.5px] leading-relaxed text-mist">
                <span className="text-faint">Assessment · </span>
                {item.assessment}
              </p>
            )}
            {item.corroboratingSources && item.corroboratingSources.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-faint">
                <span>Also confirmed by</span>
                {item.corroboratingSources.map((url) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer" className="link-brass">
                    {hostLabel(url)}
                  </a>
                ))}
              </div>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

export function DefectsList({ items, accent }: { items: Game8Defect[]; accent: string }) {
  return (
    <div className="border-t border-line">
      {items.map((item, index) => (
        <article key={`${item.defect}-${index}`} className="grid gap-x-8 gap-y-3 border-b border-line py-5 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em]" style={{ color: accent }}>
              Defect {String(index + 1).padStart(2, '0')}
            </p>
          </div>
          <div className="lg:col-span-9">
            <p className="max-w-[92ch] text-[13.5px] leading-relaxed text-ivory/95">{item.defect}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">Affected rows</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-mist">{item.affected.join(' · ')}</p>
              </div>
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">How the atlas handles it</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-mist">{item.fix}</p>
              </div>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export function ContradictionPolicy() {
  return (
    <p className="max-w-[78ch] text-[13.5px] leading-relaxed text-mist">
      Game8 is the base dataset for every map and tracker. Where a secondary source disagrees, both readings are shown
      side by side with a link to the source. The tracker keeps Game8&rsquo;s value unless the note says otherwise, so
      the map and the list never quietly diverge.
    </p>
  );
}
