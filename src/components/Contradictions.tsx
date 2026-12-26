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
          className="grid scroll-mt-24 gap-x-8 gap-y-4 border-b border-line py-6 lg:grid-cols-12"
        >
          <div className="lg:col-span-3">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span style={{ color: accent }}>{item.id}</span>
              {item.severity && (
                <span className={`rounded-[3px] border px-1.5 py-0.5 text-[10.5px] ${severityClass(item.severity)}`}>
                  {item.severity}
                </span>
              )}
            </div>
            <h3 className="mt-2 text-[15.5px] font-semibold leading-snug text-ivory">{item.topic}</h3>
            {item.quest && <p className="mt-1.5 text-[12px] text-faint">Quest: {item.quest}</p>}
            {item.confidence && (
              <p className="mt-2 text-[12px] leading-snug text-mist">
                <span className="text-faint">Confidence: </span>
                {item.confidence}
              </p>
            )}
          </div>

          <div className="lg:col-span-9">
            <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <div>
                <p className="text-[12px] font-semibold text-brass">Game8 says</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ivory/95">{item.game8Says}</p>
              </div>
              <div>
                <p className="text-[12px] font-semibold text-mist">
                  {item.otherSourceName || hostLabel(item.otherSourceUrl)} says
                </p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ivory/95">{item.otherSourceSays}</p>
                <a
                  href={item.otherSourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="link-brass mt-2 inline-flex items-center gap-1.5 text-[12px]"
                >
                  {item.otherSourceName || hostLabel(item.otherSourceUrl)}
                  <ArrowUpRightIcon className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {item.notes && (
              <p className="mt-3.5 max-w-[92ch] text-[12.5px] leading-relaxed text-mist">
                <span className="text-faint">Note: </span>
                {item.notes}
              </p>
            )}
            {item.assessment && item.assessment !== item.notes && (
              <p className="mt-2 max-w-[92ch] text-[12.5px] leading-relaxed text-mist">
                <span className="text-faint">Assessment: </span>
                {item.assessment}
              </p>
            )}
            {item.corroboratingSources && item.corroboratingSources.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-faint">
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
            <p className="font-mono text-[11px]" style={{ color: accent }}>
              Error {index + 1}
            </p>
          </div>
          <div className="lg:col-span-9">
            <p className="max-w-[92ch] text-[13.5px] leading-relaxed text-ivory/95">{item.defect}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[11.5px] font-semibold text-faint">Affected rows</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-mist">{item.affected.join(' · ')}</p>
              </div>
              <div>
                <p className="text-[11.5px] font-semibold text-faint">How this site handles it</p>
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
      When another source disagrees, both answers are shown with a link to the source. Trackers keep Game8&rsquo;s
      value unless the note says otherwise, so the map and the list stay in sync.
    </p>
  );
}
