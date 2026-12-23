import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import manifestJson from '../data/manifest.json';
import type { Ff16Data, Ff16SideQuest, GameSummary, Hunt, Manifest, Pin } from '../types';
import { useJson } from '../hooks/useJson';
import { useProgress } from '../context/ProgressContext';
import { categoryColor, RANK_COLORS } from '../lib/palette';
import { formatNumber } from '../lib/map';
import { GamePageHeader, GameTabs } from '../components/GameHeader';
import { MapCanvas, type MapFocus } from '../components/MapCanvas';
import {
  ChipButton,
  DataError,
  DataLoading,
  EmptyState,
  Meter,
  SearchField,
  Segmented,
  SelectField,
} from '../components/ui';
import { ContradictionPolicy, ContradictionsList } from '../components/Contradictions';
import { ArrowUpRightIcon, ChevronDownIcon, PinIcon } from '../components/icons';

const manifest = manifestJson as Manifest;
const summary = manifest.games.find((g) => g.id === 'ff16') as GameSummary;
const TABS = ['map', 'hunts', 'quests', 'contradictions'];
const RANK_ORDER: Record<string, number> = { S: 0, A: 1, B: 2, C: 3 };
const RANKS = ['S', 'A', 'B', 'C'];

const rewardLine = (items: { name: string; qty?: number | null }[]) =>
  items.map((item) => `${item.name}${item.qty ? ` ×${item.qty}` : ''}`).join(' · ');

// ---------------------------------------------------------------------------
// Map & pins
// ---------------------------------------------------------------------------
function MapPanel({
  data,
  activeAreaId,
  setActiveAreaId,
  focus,
  setFocus,
  onOpenHunt,
}: {
  data: Ff16Data;
  activeAreaId: string;
  setActiveAreaId: (id: string) => void;
  focus: MapFocus | null;
  setFocus: (focus: MapFocus | null) => void;
  onOpenHunt: (huntId: number) => void;
}) {
  const { state, isPinDone, togglePin } = useProgress();
  const [pinSearch, setPinSearch] = useState('');
  const [enabledCats, setEnabledCats] = useState<Set<string> | null>(null);
  const [hideFound, setHideFound] = useState(false);
  const nonce = useRef(0);

  const area = data.areas.find((a) => a.id === activeAreaId) ?? data.areas[0];
  const areaPins = useMemo(() => data.pins.filter((pin) => pin.area === area.title), [data.pins, area.title]);
  const areaCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const pin of areaPins) counts.set(pin.classification, (counts.get(pin.classification) ?? 0) + 1);
    return counts;
  }, [areaPins]);
  const areaCats = useMemo(
    () =>
      Array.from(areaCounts.keys()).sort(
        (a, b) => (areaCounts.get(b) ?? 0) - (areaCounts.get(a) ?? 0) || a.localeCompare(b),
      ),
    [areaCounts],
  );

  const filteredPins = useMemo(() => {
    const q = pinSearch.trim().toLowerCase();
    return areaPins.filter((pin) => {
      if (enabledCats !== null && !enabledCats.has(pin.classification)) return false;
      if (q) {
        const haystack = `${pin.title} ${pin.description} ${pin.classification} ${pin.rank ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (hideFound && state.ff16.pins.has(pin.id)) return false;
      return true;
    });
  }, [areaPins, enabledCats, pinSearch, hideFound, state.ff16.pins]);

  const doneInArea = useMemo(() => areaPins.filter((pin) => state.ff16.pins.has(pin.id)).length, [areaPins, state.ff16.pins]);

  const selectArea = (id: string) => {
    setActiveAreaId(id);
    setPinSearch('');
    setEnabledCats(null);
    setHideFound(false);
    setFocus(null);
  };

  const toggleCat = (cat: string) => {
    setEnabledCats((prev) => {
      const next = new Set(prev ?? areaCats);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next.size === areaCats.length ? null : next;
    });
  };

  const resetPinFilters = () => {
    setPinSearch('');
    setEnabledCats(null);
    setHideFound(false);
  };

  const focusPin = (pinId: string) => {
    nonce.current += 1;
    setFocus({ pinId, nonce: nonce.current });
  };

  const filtersActive = pinSearch.trim() !== '' || enabledCats !== null || hideFound;

  return (
    <div id="panel-map" role="tabpanel" aria-labelledby="tab-map">
      <div className="border-b border-line bg-panel/40">
        <div className="mx-auto flex max-w-[1600px] items-center gap-4 px-4 py-2.5 sm:px-6 lg:px-10">
          <span className="hidden shrink-0 font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint sm:inline">
            Region
          </span>
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
            {data.areas.map((item) => {
              const count = data.pins.filter((pin) => pin.area === item.title).length;
              const selected = item.id === activeAreaId;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectArea(item.id)}
                  className={`relative flex h-10 shrink-0 items-center gap-2 px-3 text-[13px] transition-colors ${
                    selected ? 'text-ivory' : 'text-mist hover:text-ivory'
                  }`}
                >
                  {item.title}
                  <span className={`font-mono text-[10.5px] tabular ${selected ? 'text-brass' : 'text-faint'}`}>{count}</span>
                  {selected && (
                    <span className="absolute inset-x-2 bottom-0 h-[2px]" style={{ backgroundColor: summary.accent }} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_430px]">
        <div className="relative h-[54vh] min-h-[360px] border-b border-line lg:sticky lg:top-16 lg:h-[calc(100vh-64px)] lg:border-b-0">
          <MapCanvas
            game="ff16"
            image={area.image}
            areaTitle={area.title}
            pins={filteredPins}
            doneIds={state.ff16.pins}
            onTogglePin={(pin: Pin) => togglePin('ff16', pin.id, pin.huntId)}
            focus={focus}
            onOpenHunt={onOpenHunt}
          />
        </div>

        <aside className="flex flex-col border-line bg-panel lg:sticky lg:top-16 lg:h-[calc(100vh-64px)] lg:border-l">
          <div className="shrink-0 border-b border-line p-4 lg:p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[19px] leading-tight text-ivory">{area.title} pins</h2>
              <span className="font-mono text-[11px] text-faint tabular">
                <span className="text-brasslight">{formatNumber(doneInArea)}</span> / {formatNumber(areaPins.length)} found
              </span>
            </div>
            <Meter value={doneInArea} total={areaPins.length} label={`${area.title} pins found`} className="mt-2.5" />

            <SearchField
              value={pinSearch}
              onChange={setPinSearch}
              placeholder="Search chests, marks, landmarks…"
              label="Search pins in this region"
              className="mt-4"
            />

            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-faint">Pin types</p>
              {enabledCats !== null && (
                <button type="button" onClick={() => setEnabledCats(null)} className="text-[11px] text-brass transition-colors hover:text-brasslight">
                  Show all
                </button>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {areaCats.map((cat) => (
                <ChipButton
                  key={cat}
                  active={enabledCats === null || enabledCats.has(cat)}
                  onClick={() => toggleCat(cat)}
                  count={areaCounts.get(cat)}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: categoryColor('ff16', cat) }} aria-hidden="true" />
                  {cat}
                </ChipButton>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-[12px] text-mist">
                <input type="checkbox" checked={hideFound} onChange={(event) => setHideFound(event.target.checked)} />
                Hide pins already found
              </label>
              <span className="font-mono text-[11px] text-faint tabular">
                {formatNumber(filteredPins.length)} / {formatNumber(areaPins.length)} shown
              </span>
            </div>
          </div>

          <div className="scroll-slim lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {filteredPins.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-[13px] text-ivory">No pins match these filters.</p>
                <p className="mx-auto mt-1.5 max-w-[34ch] text-[12px] leading-relaxed text-mist">
                  {area.title} holds {areaPins.length} pins in {areaCats.length} types.
                </p>
                {filtersActive && (
                  <button type="button" onClick={resetPinFilters} className="btn btn-outline btn-sm mt-4">
                    Reset pin filters
                  </button>
                )}
              </div>
            ) : (
              <ul>
                {filteredPins.map((pin) => {
                  const done = isPinDone('ff16', pin.id);
                  return (
                    <li key={pin.id} className="flex items-start gap-2.5 border-b border-line/70 px-4 py-2.5 lg:px-5">
                      <input
                        type="checkbox"
                        className="mt-[3px]"
                        checked={done}
                        onChange={() => togglePin('ff16', pin.id, pin.huntId)}
                        aria-label={`Mark ${pin.title} as ${done ? 'not found' : 'found'}`}
                      />
                      <button
                        type="button"
                        onClick={() => focusPin(pin.id)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                        aria-label={`Show ${pin.title} on the map`}
                      >
                        <span
                          className="mt-[7px] h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: categoryColor('ff16', pin.classification) }}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-[13px] ${done ? 'text-faint line-through decoration-faint/50' : 'text-ivory/95'}`}>
                            {pin.title}
                          </span>
                          <span className="mt-0.5 block truncate text-[11.5px] text-faint">
                            {pin.classification}
                            {pin.rank ? ` · Rank ${pin.rank}` : ''}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hunt board
// ---------------------------------------------------------------------------
function HuntDetails({ hunt }: { hunt: Hunt }) {
  const rewards = hunt.rewards;
  return (
    <div className="border-t border-line/70 pb-5 pt-4">
      <div className="grid gap-x-10 gap-y-5 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">Unlock condition</p>
          <p className="mt-2 text-[13px] leading-relaxed text-ivory/95">{hunt.unlockCondition ?? '—'}</p>
          {hunt.nearestObelisk && (
            <p className="mt-3 text-[12px] text-mist">
              <span className="text-faint">Nearest obelisk · </span>
              {hunt.nearestObelisk}
            </p>
          )}
        </div>
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">Rewards</p>
          <dl className="mt-2 grid grid-cols-[70px_1fr] gap-x-3 gap-y-1.5 font-mono text-[11.5px] tabular">
            <dt className="text-mist">Gil</dt>
            <dd className="text-ivory/95">{formatNumber(rewards.gil)}</dd>
            <dt className="text-mist">EXP</dt>
            <dd className="text-ivory/95">{formatNumber(rewards.exp)}</dd>
            <dt className="text-mist">AP</dt>
            <dd className="text-ivory/95">{formatNumber(rewards.ap)}</dd>
            <dt className="text-mist">Renown</dt>
            <dd className="text-ivory/95">{formatNumber(rewards.renown)}</dd>
          </dl>
          {rewards.drops.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {rewards.drops.map((drop) => (
                <span key={drop.item} className="border border-line px-1.5 py-0.5 text-[11.5px] text-ivory/95">
                  {drop.item}
                  {drop.qty ? ` ×${drop.qty}` : ''}
                </span>
              ))}
            </div>
          )}
        </div>
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">Cross-checked against</p>
          <p className="mt-2 text-[12.5px] text-mist">
            {hunt.sources.filter((source) => source !== 'game8').length > 0
              ? hunt.sources
                  .filter((source) => source !== 'game8')
                  .map((source) => (source === 'powerpyx' ? 'PowerPyx' : source === 'fandom' ? 'Final Fantasy Wiki' : source))
                  .join(' · ')
              : 'Game8 only'}
          </p>
          {hunt.game8Url && (
            <a href={hunt.game8Url} target="_blank" rel="noreferrer" className="link-brass mt-3 inline-flex items-center gap-1.5 text-[12px]">
              Game8 mark page
              <ArrowUpRightIcon className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function HuntBoard({
  data,
  pendingHuntId,
  onConsumePending,
  onLocate,
}: {
  data: Ff16Data;
  pendingHuntId: number | null;
  onConsumePending: () => void;
  onLocate: (hunt: Hunt) => void;
}) {
  const { state, isHuntDone, toggleHunt } = useProgress();
  const [query, setQuery] = useState('');
  const [rank, setRank] = useState('All');
  const [region, setRegion] = useState('All');
  const [status, setStatus] = useState<'all' | 'open' | 'done'>('all');
  const [openId, setOpenId] = useState<number | null>(null);
  const consumeRef = useRef(onConsumePending);
  consumeRef.current = onConsumePending;

  useEffect(() => {
    if (pendingHuntId == null) return;
    setQuery('');
    setRank('All');
    setRegion('All');
    setStatus('all');
    setOpenId(pendingHuntId);
    window.setTimeout(() => {
      document.getElementById(`ff16-hunt-${pendingHuntId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 120);
    consumeRef.current();
  }, [pendingHuntId]);

  const rankCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const hunt of data.hunts) counts[hunt.rank] = (counts[hunt.rank] ?? 0) + 1;
    return counts;
  }, [data.hunts]);

  const regions = useMemo(() => Array.from(new Set(data.hunts.map((hunt) => hunt.region))), [data.hunts]);

  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.hunts
      .filter((hunt) => {
        if (rank !== 'All' && hunt.rank !== rank) return false;
        if (region !== 'All' && hunt.region !== region) return false;
        if (q) {
          const haystack = `${hunt.name} ${hunt.epithet ?? ''} ${hunt.region} ${hunt.location ?? ''} ${hunt.unlockCondition ?? ''} ${
            hunt.nearestObelisk ?? ''
          }`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (RANK_ORDER[a.rank] ?? 9) - (RANK_ORDER[b.rank] ?? 9) || a.id - b.id);
  }, [data.hunts, query, rank, region]);

  const doneInBase = baseFiltered.filter((hunt) => state.ff16.hunts.has(String(hunt.id))).length;
  const filtered = baseFiltered.filter(
    (hunt) => status === 'all' || (status === 'done') === state.ff16.hunts.has(String(hunt.id)),
  );
  const defeated = state.ff16.hunts.size;
  const filtersActive = query.trim() !== '' || rank !== 'All' || region !== 'All' || status !== 'all';

  const resetFilters = () => {
    setQuery('');
    setRank('All');
    setRegion('All');
    setStatus('all');
  };

  return (
    <div id="panel-hunts" role="tabpanel" aria-labelledby="tab-hunts" className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
      <div className="flex flex-col gap-6 border-b border-line pb-7 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="kicker">The hunt board</p>
          <h2 className="mt-2.5 font-display text-[clamp(1.8rem,3vw,2.35rem)] leading-tight text-ivory">
            Thirty-two Notorious Marks
          </h2>
          <p className="mt-3 max-w-[68ch] text-[13.5px] leading-relaxed text-mist">
            Every mark is tied to its real pin on the Valisthea map. Checking a mark here marks the map pin too, and
            ticking the pin marks the hunt. Use Locate to jump straight to its region and open the pin.
          </p>
        </div>
        <div className="w-full max-w-[300px] shrink-0">
          <div className="flex items-baseline justify-between gap-3 font-mono text-[11px]">
            <span className="uppercase tracking-[0.12em] text-faint">Defeated</span>
            <span className="tabular">
              <span className="text-brasslight">{formatNumber(defeated)}</span> / {formatNumber(data.hunts.length)}
            </span>
          </div>
          <Meter value={defeated} total={data.hunts.length} label="Notorious Marks defeated" className="mt-2" />
          <p className="mt-2 font-mono text-[11px] text-faint tabular">
            S {rankCounts.S ?? 0} · A {rankCounts.A ?? 0} · B {rankCounts.B ?? 0} · C {rankCounts.C ?? 0}
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Search mark, region, lair…"
            label="Search Notorious Marks"
            className="w-full sm:w-[300px]"
          />
          <SelectField
            label="Filter hunts by region"
            value={region}
            onChange={setRegion}
            options={[{ value: 'All', label: 'All regions' }, ...regions.map((r) => ({ value: r, label: r }))]}
            className="w-[calc(50%-5px)] min-w-0 sm:w-[250px]"
          />
          <div className="ml-auto">
            <Segmented
              label="Filter hunts by completion"
              value={status}
              onChange={setStatus}
              options={[
                { value: 'all', label: 'All', count: baseFiltered.length },
                { value: 'open', label: 'Undefeated', count: baseFiltered.length - doneInBase },
                { value: 'done', label: 'Defeated', count: doneInBase },
              ]}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-faint">Rank</span>
          <ChipButton active={rank === 'All'} onClick={() => setRank('All')} count={data.hunts.length}>
            All
          </ChipButton>
          {RANKS.map((r) => (
            <ChipButton key={r} active={rank === r} onClick={() => setRank(r)} count={rankCounts[r] ?? 0}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: RANK_COLORS[r] }} aria-hidden="true" />
              {r} rank
            </ChipButton>
          ))}
          {filtersActive && (
            <button type="button" onClick={resetFilters} className="ml-2 text-[12px] text-brass transition-colors hover:text-brasslight">
              Clear filters
            </button>
          )}
        </div>
      </div>

      <p role="status" aria-live="polite" className="mt-5 border-t border-line pt-4 font-mono text-[11px] text-faint tabular">
        Showing {formatNumber(filtered.length)} of {formatNumber(data.hunts.length)} marks
      </p>

      {filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="No marks match those filters"
            action={
              <button type="button" className="btn btn-outline btn-sm" onClick={resetFilters}>
                Clear filters
              </button>
            }
          >
            Try a different rank or region. The board holds 32 Notorious Marks.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-3 hidden grid-cols-[15px_32px_minmax(0,1.55fr)_54px_minmax(0,1.15fr)_96px_92px] gap-3 border-b border-line px-1 pb-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-faint lg:grid">
            <span aria-hidden="true" />
            <span>Rank</span>
            <span>Mark</span>
            <span>Level</span>
            <span>Region · lair</span>
            <span className="text-right">Bounty</span>
            <span className="text-right">Map</span>
          </div>
          <ul>
            {filtered.map((hunt) => {
              const done = isHuntDone(hunt.id);
              const open = openId === hunt.id;
              const panelId = `ff16-hunt-detail-${hunt.id}`;
              const rankColor = RANK_COLORS[hunt.rank] ?? '#9AA3B0';
              return (
                <li key={hunt.id} id={`ff16-hunt-${hunt.id}`} className="scroll-mt-24 border-b border-line">
                  <div className="grid grid-cols-[15px_30px_minmax(0,1fr)_44px] items-start gap-3 px-1 py-3.5 lg:grid-cols-[15px_32px_minmax(0,1.55fr)_54px_minmax(0,1.15fr)_96px_92px] lg:items-center">
                    <input
                      type="checkbox"
                      className="mt-[3px] lg:mt-0"
                      checked={done}
                      onChange={() => toggleHunt(hunt.id, hunt.game8MapPinId)}
                      aria-label={`Mark ${hunt.name} as ${done ? 'not defeated' : 'defeated'}`}
                    />
                    <span
                      className="flex h-7 w-7 items-center justify-center border font-display text-[13px] font-semibold"
                      style={{ borderColor: rankColor, color: rankColor, backgroundColor: `${rankColor}14` }}
                      title={`Rank ${hunt.rank}`}
                    >
                      {hunt.rank}
                    </span>

                    <button
                      type="button"
                      onClick={() => setOpenId(open ? null : hunt.id)}
                      aria-expanded={open}
                      aria-controls={panelId}
                      className="flex min-w-0 items-start gap-2 text-left lg:items-center"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className={`text-[14px] leading-snug ${done ? 'text-faint line-through decoration-faint/50' : 'text-ivory'}`}>
                            {hunt.name}
                          </span>
                          {hunt.epithet && <span className="text-[12px] text-faint">— {hunt.epithet}</span>}
                        </span>
                        <span className="mt-0.5 block text-[12px] text-mist lg:hidden">
                          Lv. {hunt.level ?? '—'} · {hunt.location ?? hunt.region}
                        </span>
                      </span>
                      <ChevronDownIcon
                        className={`mt-1 h-4 w-4 shrink-0 text-faint transition-transform duration-150 lg:mt-0 ${open ? 'rotate-180' : ''}`}
                      />
                    </button>

                    <span className="hidden font-mono text-[11.5px] text-mist tabular lg:block">Lv. {hunt.level ?? '—'}</span>
                    <span className="hidden text-[12px] leading-snug text-mist lg:block">
                      {hunt.region}
                      {hunt.location && <span className="block text-[11.5px] text-faint">{hunt.location}</span>}
                    </span>
                    <span className="hidden text-right font-mono text-[11.5px] tabular lg:block">
                      <span className="block text-ivory/95">{formatNumber(hunt.rewards.gil)} gil</span>
                      <span className="block text-[10.5px] text-faint">{formatNumber(hunt.rewards.renown)} renown</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => onLocate(hunt)}
                      className="btn btn-outline btn-sm justify-self-end px-2.5 lg:px-3"
                      aria-label={`Locate ${hunt.name} on the ${hunt.mapArea} map`}
                    >
                      <PinIcon className="h-4 w-4" />
                      <span className="hidden lg:inline">Locate</span>
                    </button>
                  </div>
                  {open && (
                    <div id={panelId} className="lg:pl-[62px]">
                      <HuntDetails hunt={hunt} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Side quests
// ---------------------------------------------------------------------------
function SideQuestDetails({ quest }: { quest: Ff16SideQuest }) {
  const rewards = quest.rewards;
  const rewardParts = [
    ['EXP', rewards.exp],
    ['AP', rewards.ap],
    ['Gil', rewards.gil],
    ['Renown', rewards.renown],
  ] as const;
  return (
    <div className="border-t border-line/70 pb-5 pt-4">
      <div className="grid gap-x-10 gap-y-5 lg:grid-cols-2">
        <div>
          <dl className="grid grid-cols-[104px_1fr] gap-x-4 gap-y-2.5 text-[12.5px]">
            <dt className="text-faint">Prerequisite</dt>
            <dd className="text-ivory/95">{quest.chapterOrMainQuest ?? '—'}</dd>
            <dt className="text-faint">Giver</dt>
            <dd className="text-ivory/95">{quest.giver ?? '—'}</dd>
            <dt className="text-faint">Location</dt>
            <dd className="text-ivory/95">
              {quest.location ?? '—'}
              <span className="mt-0.5 block text-[12px] text-mist">{quest.region}</span>
            </dd>
            <dt className="text-faint">Rewards</dt>
            <dd>
              <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11.5px] tabular">
                {rewardParts.map(([label, value]) => (
                  <span key={label} className="whitespace-nowrap">
                    <span className="text-faint">{label} </span>
                    <span className={value == null ? 'text-faint' : 'text-ivory/95'}>{formatNumber(value)}</span>
                  </span>
                ))}
              </div>
              {rewards.items.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {rewards.items.map((item) => (
                    <span key={item.name} className="border border-line px-1.5 py-0.5 text-[11.5px] text-ivory/95">
                      {item.name}
                      {item.qty ? ` ×${item.qty}` : ''}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-[12px] text-faint">No item rewards listed</p>
              )}
            </dd>
          </dl>
        </div>

        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">Why it matters</p>
          <p className="mt-2 text-[13px] leading-relaxed text-ivory/95">
            {quest.notableUnlock ?? 'A standard side quest; no unique unlock recorded.'}
          </p>
          {quest.notableUnlockBasis && (
            <p className="mt-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-faint">
              Basis · {quest.notableUnlockBasis}
            </p>
          )}
          {quest.isDlc && (
            <p className="mt-3 border-l border-brass/35 pl-3 text-[12px] leading-relaxed text-mist">
              Added by {quest.dlc ?? 'The Rising Tide'}. Not on Game8&rsquo;s base list; verified against RPG Site and
              Push Square.
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {quest.game8Url && (
              <a href={quest.game8Url} target="_blank" rel="noreferrer" className="link-brass inline-flex items-center gap-1.5 text-[12px]">
                Game8 quest page
                <ArrowUpRightIcon className="h-3.5 w-3.5" />
              </a>
            )}
            {quest.sourceUrl && (
              <a href={quest.sourceUrl} target="_blank" rel="noreferrer" className="link-brass inline-flex items-center gap-1.5 text-[12px]">
                RPG Site guide
                <ArrowUpRightIcon className="h-3.5 w-3.5" />
              </a>
            )}
            {quest.alsoConfirmedBy && (
              <a href={quest.alsoConfirmedBy} target="_blank" rel="noreferrer" className="link-brass inline-flex items-center gap-1.5 text-[12px]">
                Push Square
                <ArrowUpRightIcon className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SideQuestBoard({ data }: { data: Ff16Data }) {
  const { state, isQuestDone, toggleQuest } = useProgress();
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('All');
  const [edition, setEdition] = useState<'all' | 'base' | 'dlc'>('all');
  const [status, setStatus] = useState<'all' | 'open' | 'done'>('all');
  const [notableOnly, setNotableOnly] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [limit, setLimit] = useState(30);

  useEffect(() => {
    setLimit(30);
  }, [query, region, edition, status, notableOnly]);

  const regions = useMemo(() => Array.from(new Set(data.sideQuests.map((quest) => quest.region))), [data.sideQuests]);
  const notableCount = useMemo(() => data.sideQuests.filter((quest) => quest.notableUnlock).length, [data.sideQuests]);
  const dlcCount = useMemo(() => data.sideQuests.filter((quest) => quest.isDlc).length, [data.sideQuests]);

  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.sideQuests.filter((quest) => {
      if (region !== 'All' && quest.region !== region) return false;
      if (edition === 'dlc' && !quest.isDlc) return false;
      if (edition === 'base' && quest.isDlc) return false;
      if (notableOnly && !quest.notableUnlock) return false;
      if (q) {
        const haystack = `${quest.name} ${quest.region} ${quest.location ?? ''} ${quest.giver ?? ''} ${
          quest.chapterOrMainQuest ?? ''
        } ${quest.notableUnlock ?? ''} ${rewardLine(quest.rewards.items)}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [data.sideQuests, query, region, edition, notableOnly]);

  const doneInBase = baseFiltered.filter((quest) => state.ff16.quests.has(String(quest.id))).length;
  const filtered = baseFiltered.filter(
    (quest) => status === 'all' || (status === 'done') === state.ff16.quests.has(String(quest.id)),
  );
  const visible = filtered.slice(0, limit);
  const doneAll = state.ff16.quests.size;
  const filtersActive = query.trim() !== '' || region !== 'All' || edition !== 'all' || status !== 'all' || notableOnly;

  const resetFilters = () => {
    setQuery('');
    setRegion('All');
    setEdition('all');
    setStatus('all');
    setNotableOnly(false);
  };

  return (
    <div id="panel-quests" role="tabpanel" aria-labelledby="tab-quests" className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
      <div className="flex flex-col gap-6 border-b border-line pb-7 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="kicker">The quest ledger</p>
          <h2 className="mt-2.5 font-display text-[clamp(1.8rem,3vw,2.35rem)] leading-tight text-ivory">
            87 side quests, base game and Rising Tide
          </h2>
          <p className="mt-3 max-w-[68ch] text-[13.5px] leading-relaxed text-mist">
            76 quests from the base game and 11 from The Rising Tide, with givers, prerequisites, rewards and the
            unlocks worth doing them for. Side quests are not pinned on the Valisthea maps; this ledger sits beside the
            hunt board.
          </p>
        </div>
        <div className="w-full max-w-[280px] shrink-0">
          <div className="flex items-baseline justify-between gap-3 font-mono text-[11px]">
            <span className="uppercase tracking-[0.12em] text-faint">Recorded</span>
            <span className="tabular">
              <span className="text-brasslight">{formatNumber(doneAll)}</span> / {formatNumber(data.sideQuests.length)}
            </span>
          </div>
          <Meter value={doneAll} total={data.sideQuests.length} label="FFXVI side quests recorded" className="mt-2" />
          <p className="mt-2 text-[11.5px] text-faint">
            {formatNumber(data.sideQuests.length - doneAll)} still open on this browser
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Search quest, giver, unlock…"
            label="Search side quests"
            className="w-full sm:w-[300px]"
          />
          <SelectField
            label="Filter side quests by region"
            value={region}
            onChange={setRegion}
            options={[{ value: 'All', label: 'All regions' }, ...regions.map((r) => ({ value: r, label: r }))]}
            className="w-[calc(50%-5px)] min-w-0 sm:w-[250px]"
          />
          <Segmented
            label="Filter side quests by edition"
            value={edition}
            onChange={setEdition}
            options={[
              { value: 'all', label: 'All', count: data.sideQuests.length },
              { value: 'base', label: 'Base game', count: data.sideQuests.length - dlcCount },
              { value: 'dlc', label: 'Rising Tide', count: dlcCount },
            ]}
          />
          <div className="ml-auto">
            <Segmented
              label="Filter side quests by completion"
              value={status}
              onChange={setStatus}
              options={[
                { value: 'all', label: 'All', count: baseFiltered.length },
                { value: 'open', label: 'Open', count: baseFiltered.length - doneInBase },
                { value: 'done', label: 'Done', count: doneInBase },
              ]}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-[12px] text-mist">
            <input type="checkbox" checked={notableOnly} onChange={(event) => setNotableOnly(event.target.checked)} />
            Notable unlocks only <span className="font-mono text-[10.5px] text-faint">({notableCount})</span>
          </label>
          <p role="status" aria-live="polite" className="font-mono text-[11px] text-faint tabular">
            Showing {formatNumber(visible.length)} of {formatNumber(filtered.length)} matching ·{' '}
            {formatNumber(data.sideQuests.length)} in the ledger
          </p>
          {filtersActive && (
            <button type="button" onClick={resetFilters} className="text-[12px] text-brass transition-colors hover:text-brasslight">
              Clear filters
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No side quests match those filters"
            action={
              <button type="button" className="btn btn-outline btn-sm" onClick={resetFilters}>
                Clear filters
              </button>
            }
          >
            Try a different region or edition. The ledger holds 87 quests across the base game and The Rising Tide.
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-6 border-t border-line">
          {visible.map((quest) => {
            const done = isQuestDone('ff16', String(quest.id));
            const open = openId === quest.id;
            const panelId = `ff16-quest-detail-${quest.id}`;
            return (
              <li key={quest.id} className="border-b border-line">
                <div className="flex items-start gap-3 py-3.5">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={done}
                    onChange={() => toggleQuest('ff16', String(quest.id))}
                    aria-label={`Mark ${quest.name} as ${done ? 'not complete' : 'complete'}`}
                  />
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : quest.id)}
                    aria-expanded={open}
                    aria-controls={panelId}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className={`text-[14px] leading-snug ${done ? 'text-faint line-through decoration-faint/50' : 'text-ivory'}`}>
                          {quest.name}
                        </span>
                        {quest.isDlc && (
                          <span className="border border-brass/40 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-brass">
                            {quest.dlc ?? 'DLC'}
                          </span>
                        )}
                        {quest.notableUnlock && (
                          <span className="border border-linestrong px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-mist">
                            Unlock
                          </span>
                        )}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-mist">
                        <span>{quest.region}</span>
                        {quest.location && (
                          <>
                            <span className="text-faint">·</span>
                            <span>{quest.location}</span>
                          </>
                        )}
                        {quest.giver && (
                          <>
                            <span className="text-faint">·</span>
                            <span>{quest.giver}</span>
                          </>
                        )}
                      </span>
                    </span>
                    <ChevronDownIcon
                      className={`mt-1 h-4 w-4 shrink-0 text-faint transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
                    />
                  </button>
                </div>
                {open && (
                  <div id={panelId} className="pl-0 sm:pl-7">
                    <SideQuestDetails quest={quest} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {visible.length < filtered.length && (
        <button type="button" className="btn btn-outline mt-6 w-full" onClick={() => setLimit((n) => n + 30)}>
          Show 30 more · {formatNumber(filtered.length - visible.length)} remaining
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
function ContradictionsPanel({ data }: { data: Ff16Data }) {
  return (
    <div
      id="panel-contradictions"
      role="tabpanel"
      aria-labelledby="tab-contradictions"
      className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14"
    >
      <div className="max-w-[78ch]">
        <p className="kicker">The margin notes</p>
        <h2 className="mt-2.5 font-display text-[clamp(1.8rem,3vw,2.35rem)] leading-tight text-ivory">
          {data.contradictions.length} recorded disagreements
        </h2>
        <p className="mt-3 text-[13.5px] leading-relaxed text-mist">
          The places where PowerPyx, the Final Fantasy Wiki, RPG Site or TrueTrophies read differently — including a few
          where Game8 disagrees with itself.
        </p>
      </div>

      <div className="mt-7">
        <ContradictionPolicy />
      </div>

      <div className="mt-8">
        <ContradictionsList items={data.contradictions} idPrefix="ff16" accent={summary.accent} />
      </div>

      <p className="mt-8 text-[12.5px] text-faint">
        Every count and source for all three worlds is collected on the{' '}
        <Link to="/sources" className="link-brass">
          Sources &amp; contradictions
        </Link>{' '}
        page.
      </p>
    </div>
  );
}

export function Ff16Page() {
  const { data, loading, error, reload } = useJson<Ff16Data>('data/ff16.json');
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeAreaId, setActiveAreaId] = useState('sanbreque');
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [pendingHuntId, setPendingHuntId] = useState<number | null>(null);
  const nonce = useRef(0);

  const rawTab = searchParams.get('tab');
  const tab = rawTab && TABS.includes(rawTab) ? rawTab : 'map';

  const writeTab = (next: string) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'map') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  const changeTab = (next: string) => {
    if (next !== 'map') setFocus(null);
    if (next !== 'hunts') setPendingHuntId(null);
    writeTab(next);
  };

  const locateHunt = (hunt: Hunt) => {
    if (!data) return;
    const target = data.areas.find((area) => area.title === hunt.mapArea) ?? data.areas[0];
    nonce.current += 1;
    setPendingHuntId(null);
    setActiveAreaId(target.id);
    setFocus({ pinId: hunt.game8MapPinId, nonce: nonce.current });
    writeTab('map');
  };

  const openHuntFromPin = (huntId: number) => {
    setFocus(null);
    setPendingHuntId(huntId);
    writeTab('hunts');
  };

  if (!data) {
    return error ? <DataError message={error} onRetry={reload} /> : <DataLoading label="Final Fantasy XVI · Valisthea" />;
  }

  const firstArea = data.areas.find((area) => area.id === activeAreaId) ?? data.areas[0];

  return (
    <>
      <GamePageHeader
        summary={summary}
        lede="Five region plates on Valisthea, a hunt board synced pin-for-pin to the map, and 87 side quests across the base game and The Rising Tide."
        stats={[
          { label: 'Map pins', value: formatNumber(data.pins.length) },
          { label: 'Marks', value: formatNumber(data.hunts.length) },
          { label: 'Side quests', value: formatNumber(data.sideQuests.length) },
          { label: 'Disagreements', value: formatNumber(data.contradictions.length) },
        ]}
      />
      <GameTabs
        label="Final Fantasy XVI sections"
        accent={summary.accent}
        active={tab}
        onChange={changeTab}
        tabs={[
          { id: 'map', label: 'Map & pins', count: data.pins.length },
          { id: 'hunts', label: 'Hunt board', count: data.hunts.length },
          { id: 'quests', label: 'Side quests', count: data.sideQuests.length },
          { id: 'contradictions', label: 'Contradictions', count: data.contradictions.length },
        ]}
      />
      {tab === 'map' && (
        <MapPanel
          data={data}
          activeAreaId={firstArea.id}
          setActiveAreaId={setActiveAreaId}
          focus={focus}
          setFocus={setFocus}
          onOpenHunt={openHuntFromPin}
        />
      )}
      {tab === 'hunts' && (
        <HuntBoard
          data={data}
          pendingHuntId={pendingHuntId}
          onConsumePending={() => setPendingHuntId(null)}
          onLocate={locateHunt}
        />
      )}
      {tab === 'quests' && <SideQuestBoard data={data} />}
      {tab === 'contradictions' && <ContradictionsPanel data={data} />}
      {loading && (
        <p className="sr-only" role="status">
          Refreshing dataset
        </p>
      )}
    </>
  );
}
