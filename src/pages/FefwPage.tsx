import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import manifestJson from '../data/manifest.json';
import type { FefwData, FefwQuest, GameSummary, Manifest, Pin } from '../types';
import { useJson } from '../hooks/useJson';
import { useProgress } from '../context/ProgressContext';
import { categoryColor, pinGroups } from '../lib/palette';
import { formatNumber } from '../lib/map';
import { GamePageHeader, GameTabs } from '../components/GameHeader';
import { MapCanvas, type MapFocus } from '../components/MapCanvas';
import {
  Checkbox,
  ChipButton,
  DataError,
  DataLoading,
  EmptyState,
  Meter,
  SearchField,
  Segmented,
  SelectField,
} from '../components/ui';
import { ContradictionPolicy, ContradictionsList, DefectsList } from '../components/Contradictions';
import { ArrowUpRightIcon, ChevronDownIcon } from '../components/icons';

import { DagdaArchive, DagdaAtlas } from '../components/Dagda';
import dagda from '../data/dagda.json';
import { mapImageUrl } from '../lib/map';

const categories = new Map(Object.entries(dagda.classes));
const manifest = manifestJson as Manifest;
const summary = manifest.games.find((g) => g.id === 'fefw') as GameSummary;
const ALL_ROUTES = ['Cai', 'Dietrich', 'Theodora', 'Leda'];
const TABS = ['map', 'atlas', 'archive', 'requests', 'contradictions'];

const TYPE_COLORS: Record<string, string> = {
  Subquest: '#D4AF6A',
  Kindness: '#C98B8B',
  Perform: '#6FA89A',
  'Send Supplies': '#7AA7E8',
  Recruitment: '#8FA56D',
  Paralogue: '#C2544A',
  'Challenge Letter': '#93A3B8',
};

const typeColor = (type: string) => TYPE_COLORS[type] ?? '#A7B0BF';

const chapterOptions = [
  { value: 'all', label: 'All chapters' },
  ...['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'].map((c) => ({
    value: `c:${c}`,
    label: `Chapter ${c}`,
  })),
  { value: 'p3:2', label: 'Part 3 · 2nd section' },
  { value: 'p3:3', label: 'Part 3 · 3rd section' },
  { value: 'none', label: 'No chapter (recruitment)' },
];

function chapterKeys(quest: FefwQuest, route: string): string[] {
  const keys: string[] = [];
  if (route !== 'All') {
    const value = quest.chapters[route];
    if (value) keys.push(`c:${value}`);
  } else {
    for (const value of Object.values(quest.chapters)) {
      if (value && !keys.includes(`c:${value}`)) keys.push(`c:${value}`);
    }
  }
  if (keys.length) return keys;
  if (quest.part === 'Part 3') {
    return [(quest.timing ?? '').includes('3rd') ? 'p3:3' : 'p3:2'];
  }
  return ['none'];
}

function chapterSummary(quest: FefwQuest, route: string): string {
  if (route !== 'All') {
    const value = quest.chapters[route];
    if (value) return `Chapter ${value}`;
    return quest.part === 'Part 3' ? quest.timing ?? 'Part 3' : 'No chapter';
  }
  const values = Array.from(new Set(Object.values(quest.chapters).filter(Boolean))) as string[];
  if (values.length === 0) return quest.part === 'Part 3' ? quest.timing ?? 'Part 3' : 'No chapter';
  if (values.length === 1) return `Chapter ${values[0]}`;
  return `Chapters ${values.join(' / ')}`;
}

function RouteTable({ quest }: { quest: FefwQuest }) {
  const rows = quest.routes.length ? quest.routes : ALL_ROUTES;
  return (
    <table className="w-full border-collapse text-left text-[12px]">
      <thead>
        <tr className="text-faint">
          <th className="pb-2 font-medium">Route</th>
          <th className="pb-2 font-medium">Chapter</th>
          <th className="pb-2 font-medium">Deadline</th>
          <th className="pb-2 font-medium">Available?</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((route) => {
          const runs = quest.routes.length === 0 || quest.routes.includes(route);
          return (
            <tr key={route} className="border-t border-line/70">
              <td className="py-1.5 text-ivory/95">{route}</td>
              <td className="py-1.5 font-mono text-[11.5px] text-mist tabular">
                {runs ? quest.chapters[route] ?? (quest.part === 'Part 3' ? quest.timing ?? '—' : '—') : '—'}
              </td>
              <td className="py-1.5 font-mono text-[11.5px] text-mist tabular">
                {runs ? quest.deadlines[route] ?? '—' : '—'}
              </td>
              <td className="py-1.5 text-[11.5px] text-faint">{runs ? 'Yes' : 'No'}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function QuestDetails({ quest }: { quest: FefwQuest }) {
  const hasRewards = quest.rewards.items.length > 0 || quest.rewards.gold || quest.rewards.renown;
  return (
    <div className="border-t border-line/70 pb-5 pt-4">
      <div className="grid gap-x-10 gap-y-5 lg:grid-cols-2">
        <div>
          {quest.objective && <p className="text-[13.5px] leading-relaxed text-ivory/95">{quest.objective}</p>}
          <dl className="mt-4 grid grid-cols-[92px_1fr] gap-x-4 gap-y-2 text-[12.5px]">
            <dt className="text-faint">Location</dt>
            <dd className="text-ivory/95">{quest.location ?? '—'}</dd>
            <dt className="text-faint">Requester</dt>
            <dd className="text-ivory/95">{quest.requester ?? '—'}</dd>
            <dt className="text-faint">Window</dt>
            <dd className="text-ivory/95">{quest.timing ?? 'See route table'}</dd>
            <dt className="text-faint">Rewards</dt>
            <dd>
              {hasRewards ? (
                <span className="flex flex-wrap items-center gap-1.5">
                  {quest.rewards.items.map((item) => (
                    <span key={item} className="border border-line px-1.5 py-0.5 text-[11.5px] text-ivory/95">
                      {item}
                    </span>
                  ))}
                  {quest.rewards.gold && <span className="font-mono text-[11.5px] text-brass/90">{quest.rewards.gold}</span>}
                  {quest.rewards.renown && (
                    <span className="font-mono text-[11.5px] text-brass/90">{quest.rewards.renown}</span>
                  )}
                </span>
              ) : (
                <span className="text-faint">No rewards listed</span>
              )}
            </dd>
            {quest.recruitableCharacter && (
              <>
                <dt className="text-faint">Recruits</dt>
                <dd className="text-ivory/95">
                  {quest.recruitableCharacter}
                  {quest.recruitmentPathRequirements && (
                    <span className="mt-1 block text-[12px] text-mist">{quest.recruitmentPathRequirements}</span>
                  )}
                </dd>
              </>
            )}
            {quest.paralogue?.owner && (
              <>
                <dt className="text-faint">Paralogue</dt>
                <dd className="text-ivory/95">
                  {quest.paralogue.owner}
                  {Object.entries(quest.paralogue.acceptWindows).length > 0 && (
                    <span className="mt-1 block font-mono text-[11.5px] text-mist">
                      {Object.entries(quest.paralogue.acceptWindows)
                        .map(([route, window]) => `${route} ${window}`)
                        .join(' · ')}
                    </span>
                  )}
                </dd>
              </>
            )}
          </dl>

          {quest.flavorText && (
            <blockquote className="mt-4 border-l border-brass/35 pl-3 text-[12.5px] leading-relaxed text-mist">
              &ldquo;{quest.flavorText}&rdquo;
            </blockquote>
          )}
        </div>

        <div>
          <p className="text-[12px] font-semibold text-faint">Chapters and deadlines</p>
          <div className="mt-2.5">
            <RouteTable quest={quest} />
          </div>
          {quest.dataQuality.length > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="text-[12px] font-semibold text-[#C9A36A]">Data notes</p>
              <ul className="mt-1.5 space-y-1 text-[12px] leading-relaxed text-mist">
                {quest.dataQuality.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          )}
          {quest.game8Url && (
            <a
              href={quest.game8Url}
              target="_blank"
              rel="noreferrer"
              className="link-brass mt-4 inline-flex items-center gap-1.5 text-[12px]"
            >
              Game8 quest page
              <ArrowUpRightIcon className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function RequestsPanel({ data }: { data: FefwData }) {
  const { state, isQuestDone, toggleQuest } = useProgress();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('All');
  const [route, setRoute] = useState('All');
  const [chapter, setChapter] = useState('all');
  const [part, setPart] = useState('All');
  const [status, setStatus] = useState<'all' | 'open' | 'done'>('all');
  const [limit, setLimit] = useState(40);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    setLimit(40);
  }, [query, type, route, chapter, part, status]);

  const types = useMemo(() => {
    const counts = new Map<string, number>();
    for (const quest of data.quests) counts.set(quest.questType, (counts.get(quest.questType) ?? 0) + 1);
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [data.quests]);

  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.quests.filter((quest) => {
      if (type !== 'All' && quest.questType !== type) return false;
      if (route !== 'All') {
        const applies = quest.routes.length === 0 || quest.routes.includes(route);
        if (!applies) return false;
      }
      if (part !== 'All' && quest.part !== part) return false;
      if (chapter !== 'all' && !chapterKeys(quest, route).includes(chapter)) return false;
      if (q) {
        const haystack = `${quest.name} ${quest.questType} ${quest.requester ?? ''} ${quest.location ?? ''} ${
          quest.objective ?? ''
        } ${quest.routeLabel}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [data.quests, query, type, route, chapter, part]);

  const doneInBase = useMemo(
    () => baseFiltered.filter((quest) => state.fefw.quests.has(quest.id)).length,
    [baseFiltered, state.fefw.quests],
  );

  const filtered = useMemo(() => {
    if (status === 'all') return baseFiltered;
    return baseFiltered.filter((quest) => (status === 'done') === state.fefw.quests.has(quest.id));
  }, [baseFiltered, status, state.fefw.quests]);

  const visible = filtered.slice(0, limit);
  const doneAll = state.fefw.quests.size;
  const filtersActive = type !== 'All' || route !== 'All' || chapter !== 'all' || part !== 'All' || status !== 'all' || query.trim() !== '';

  const resetFilters = () => {
    setQuery('');
    setType('All');
    setRoute('All');
    setChapter('all');
    setPart('All');
    setStatus('all');
  };

  return (
    <div id="panel-requests" role="tabpanel" aria-labelledby="tab-requests" className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
      <div className="flex flex-col gap-6 border-b border-line pb-7 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-[clamp(1.6rem,2.6vw,2rem)] font-semibold leading-tight tracking-[-0.02em] text-ivory">
            Requests
          </h2>
          <p className="mt-2.5 max-w-[70ch] text-[13.5px] leading-relaxed text-mist">
            All 178 requests as Game8 lists them, with the chapter and deadline for each route. Where Game8&rsquo;s
            chapter text is unclear, the route table is the source of truth.
          </p>
        </div>
        <div className="w-full max-w-[280px] shrink-0">
          <div className="flex items-baseline justify-between gap-3 font-mono text-[11.5px]">
            <span className="text-faint">Marked</span>
            <span className="tabular">
              <span className="text-brasslight">{formatNumber(doneAll)}</span> / {formatNumber(data.quests.length)}
            </span>
          </div>
          <Meter value={doneAll} total={data.quests.length} label="Fortune's Weave requests marked" className="mt-2" />
          <p className="mt-2 text-[12px] text-faint">{formatNumber(data.quests.length - doneAll)} still open</p>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Search requests"
            label="Search requests"
            className="w-full sm:w-[300px]"
          />
          <SelectField
            label="Filter by route"
            value={route}
            onChange={setRoute}
            options={[
              { value: 'All', label: 'All routes' },
              ...ALL_ROUTES.map((r) => ({ value: r, label: `${r} route` })),
            ]}
            className="w-[calc(50%-5px)] sm:w-[150px]"
          />
          <SelectField
            label="Filter by chapter or timing"
            value={chapter}
            onChange={setChapter}
            options={chapterOptions}
            className="w-[calc(50%-5px)] sm:w-[190px]"
          />
          <SelectField
            label="Filter by part"
            value={part}
            onChange={setPart}
            options={[
              { value: 'All', label: 'All parts' },
              { value: 'Part 1', label: 'Part 1' },
              { value: 'Part 3', label: 'Part 3' },
            ]}
            className="w-[calc(50%-5px)] sm:w-[130px]"
          />
          <div className="ml-auto">
            <Segmented
              label="Filter by completion"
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

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[12px] text-faint">Type</span>
          <ChipButton active={type === 'All'} onClick={() => setType('All')} count={data.quests.length}>
            All
          </ChipButton>
          {types.map(([name, count]) => (
            <ChipButton key={name} active={type === name} onClick={() => setType(name)} count={count}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: typeColor(name) }} aria-hidden="true" />
              {name}
            </ChipButton>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p role="status" aria-live="polite" className="text-[12px] text-faint tabular">
          Showing {formatNumber(visible.length)} of {formatNumber(filtered.length)}
          {filtersActive ? ` matching (${formatNumber(data.quests.length)} total)` : ' requests'}
        </p>
        {filtersActive && (
          <button type="button" onClick={resetFilters} className="text-[12.5px] text-brass transition-colors hover:text-brasslight">
            Clear filters
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="No requests match these filters"
            action={
              <button type="button" className="btn btn-outline btn-sm" onClick={resetFilters}>
                Clear filters
              </button>
            }
          >
            Try a shorter search, or set the route and chapter filters back to all. All 178 requests are still here.
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-3 border-t border-line">
          {visible.map((quest) => {
            const done = isQuestDone('fefw', quest.id);
            const open = openId === quest.id;
            const panelId = `fefw-quest-${quest.id}`;
            return (
              <li key={quest.id} className="border-b border-line">
                <div className="flex items-start gap-3 py-3.5">
                  <Checkbox
                    checked={done}
                    onChange={() => toggleQuest('fefw', quest.id)}
                    label={`Mark ${quest.name} as ${done ? 'not complete' : 'complete'}`}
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
                        <span
                          className={`text-[14px] leading-snug ${
                            done ? 'text-faint line-through decoration-faint/50' : 'text-ivory'
                          }`}
                        >
                          {quest.name}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[11.5px] text-faint">
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: typeColor(quest.questType) }} aria-hidden="true" />
                          {quest.questType}
                        </span>
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-mist">
                        <span>{quest.part}</span>
                        <span className="text-faint">·</span>
                        <span>{quest.routeLabel}</span>
                        <span className="text-faint">·</span>
                        <span>{chapterSummary(quest, route)}</span>
                        {quest.recruitableCharacter && (
                          <>
                            <span className="text-faint">·</span>
                            <span>Recruits {quest.recruitableCharacter}</span>
                          </>
                        )}
                        {quest.location && (
                          <>
                            <span className="text-faint">·</span>
                            <span>{quest.location}</span>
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
                    <QuestDetails quest={quest} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {visible.length < filtered.length && (
        <button type="button" className="btn btn-outline mt-6 w-full" onClick={() => setLimit((n) => n + 40)}>
          Show 40 more ({formatNumber(filtered.length - visible.length)} left)
        </button>
      )}
    </div>
  );
}

function ContradictionsPanel({ data }: { data: FefwData }) {
  return (
    <div
      id="panel-contradictions"
      role="tabpanel"
      aria-labelledby="tab-contradictions"
      className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14"
    >
      <div className="max-w-[78ch]">
        <h2 className="text-[clamp(1.6rem,2.6vw,2rem)] font-semibold leading-tight tracking-[-0.02em] text-ivory">
          {data.contradictions.length} guide conflicts and {data.game8DataDefects.length} Game8 errors
        </h2>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-mist">
          Places where another guide gives a different answer, plus errors inside Game8&rsquo;s own records. Each entry
          links to the source that disagrees.
        </p>
      </div>

      <div className="mt-6">
        <ContradictionPolicy />
      </div>

      <h3 className="mt-9 border-t border-line pt-5 text-[17px] font-semibold text-ivory">Guide conflicts</h3>
      <div className="mt-3">
        <ContradictionsList items={data.contradictions} idPrefix="fefw" accent={summary.accent} />
      </div>

      <h3 className="mt-10 text-[17px] font-semibold text-ivory">Game8 errors</h3>
      <p className="mt-2 max-w-[76ch] text-[13px] leading-relaxed text-mist">
        Problems in Game8&rsquo;s own records that needed a fix before the data could be used.
      </p>
      <div className="mt-3">
        <DefectsList items={data.game8DataDefects} accent={summary.accent} />
      </div>

      <p className="mt-7 text-[12.5px] text-faint">
        All counts and sources for the three games are on the{' '}
        <Link to="/sources" className="link-brass">
          Sources and conflicts
        </Link>{' '}
        page.
      </p>
    </div>
  );
}

function MapPanel({ data }: { data: FefwData }) {
  const { state, isPinDone, togglePin } = useProgress();
  const [activeAreaId, setActiveAreaId] = useState(data.areas[0]?.id ?? 'cai');
  const [explorer, setExplorer] = useState(false);
  const [pinSearch, setPinSearch] = useState('');
  const [enabledCats, setEnabledCats] = useState<Set<string> | null>(null);
  const [hideFound, setHideFound] = useState(false);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const nonce = useRef(0);

  const area = data.areas.find((a) => a.id === activeAreaId) ?? data.areas[0];
  const areaPins = useMemo(() => data.pins.filter((pin) => pin.area === area.title), [data.pins, area.title]);
  const areaCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const pin of areaPins) counts.set(pin.classification, (counts.get(pin.classification) ?? 0) + 1);
    return counts;
  }, [areaPins]);

  const areaCats = useMemo(() => Array.from(areaCounts.keys()), [areaCounts]);

  // Only depend on the progress set while hiding found pins, so ticking a pin
  // does not rebuild the marker layer and close its open popup.
  const hiddenPins = hideFound ? state.fefw.pins : null;
  const filteredPins = useMemo(() => {
    const q = pinSearch.trim().toLowerCase();
    return areaPins.filter((pin) => {
      if (enabledCats !== null && !enabledCats.has(pin.classification)) return false;
      if (q) {
        const haystack = `${pin.title} ${pin.description} ${pin.classification} ${pin.region ?? ''} ${pin.facts?.map(f => `${f.label} ${f.value}`).join(' ') ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (hiddenPins && hiddenPins.has(pin.id)) return false;
      return true;
    });
  }, [areaPins, enabledCats, pinSearch, hiddenPins]);

  const doneInArea = useMemo(
    () => areaPins.filter((pin) => state.fefw.pins.has(pin.id)).length,
    [areaPins, state.fefw.pins],
  );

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

  const groupedCats = useMemo(() => {
    const seen = new Set<string>();
    const groups = (pinGroups.fefw ?? []).map((group) => {
      const cats = group.classifications.filter((c) => areaCounts.has(c));
      cats.forEach((c) => seen.add(c));
      return { title: group.title, cats };
    });
    const extras = areaCats.filter((c) => !seen.has(c));
    if (extras.length) groups.push({ title: 'Other', cats: extras });
    return groups.filter((group) => group.cats.length > 0);
  }, [areaCounts, areaCats]);

  const filtersActive = pinSearch.trim() !== '' || enabledCats !== null || hideFound;

  return (
    <div id="panel-map" role="tabpanel" aria-labelledby="tab-map">
      <div className="border-b border-line bg-panel/40">
        <div className="mx-auto flex max-w-[1600px] items-center gap-4 px-4 py-1.5 sm:px-6 lg:px-10">
          <div className="flex flex-wrap items-center gap-x-1">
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
        <div className="relative h-[54vh] min-h-[360px] border-b border-line lg:sticky lg:top-14 lg:h-[calc(100vh-56px)] lg:border-b-0">
          <label className="absolute right-3 top-3 z-10 flex cursor-pointer items-center gap-2 rounded border border-line bg-obsidian/95 px-3 py-2 text-xs text-ivory">
            <input type="checkbox" checked={explorer} onChange={e => { setFocus(null); setExplorer(e.target.checked); }} /> Game8 Explorer
          </label>
          <MapCanvas
            game="fefw"
            image={area.image}
            areaTitle={area.title}
            pins={filteredPins}
            markerIcons={explorer ? categories : undefined}
            doneIds={state.fefw.pins}
            onTogglePin={(pin: Pin) => togglePin('fefw', pin.id)}
            focus={focus}
          />
        </div>

        <aside className="flex flex-col border-line bg-panel lg:sticky lg:top-14 lg:h-[calc(100vh-56px)] lg:border-l">
          <div className="shrink-0 border-b border-line p-4 lg:p-5 lg:max-h-[68vh] lg:overflow-auto">
            {explorer && <p className="kicker mb-2">{dagda.routes.find(r => r.id === area.title)?.note}</p>}
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[17px] font-semibold leading-tight text-ivory">{area.title} pins</h2>
              <span className="font-mono text-[11.5px] text-faint tabular">
                <span className="text-brasslight">{formatNumber(doneInArea)}</span> / {formatNumber(areaPins.length)} found
              </span>
            </div>
            <Meter value={doneInArea} total={areaPins.length} label={`${area.title} pins found`} className="mt-2.5" />

            <SearchField
              value={pinSearch}
              onChange={setPinSearch}
              placeholder="Search pins on this map"
              label="Search map pins"
              className="mt-4"
            />

            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-[12px] text-faint">Pin types</p>
              {enabledCats !== null && (
                <button
                  type="button"
                  onClick={() => setEnabledCats(null)}
                  className="text-[11px] text-brass transition-colors hover:text-brasslight"
                >
                  Show all
                </button>
              )}
            </div>

            <div className="mt-1.5">
                {explorer && <div className="flex flex-wrap gap-2 text-xs text-brasslight">
                  {dagda.groups.map(group => <button key={group.id} title={group.hint} onClick={() => setEnabledCats(new Set(areaCats.filter(cat => categories.get(cat)?.group === group.id)))}>{group.name}</button>)}
                </div>}
              {groupedCats.map((group) => (
                <div key={group.title} className="mt-2.5">
                  <p className="text-[11.5px] text-faint">{group.title}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {group.cats.map((cat) => (
                      <ChipButton
                        key={cat}
                        active={enabledCats === null || enabledCats.has(cat)}
                        onClick={() => toggleCat(cat)}
                        count={areaCounts.get(cat)}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: categoryColor('fefw', cat) }}
                          aria-hidden="true"
                        />
                        {explorer && <img alt="" width="18" height="18" src={mapImageUrl(`dagda/${categories.get(cat)?.icon}`)} />}
                        {cat}
                      </ChipButton>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-mist">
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
                  const done = isPinDone('fefw', pin.id);
                  return (
                    <li key={pin.id} className="flex items-start gap-2.5 border-b border-line/70 px-4 py-2.5 lg:px-5">
                      <Checkbox
                        checked={done}
                        onChange={() => togglePin('fefw', pin.id)}
                        label={`Mark ${pin.title} as ${done ? 'not found' : 'found'}`}
                      />
                      <button
                        type="button"
                        onClick={() => focusPin(pin.id)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                        aria-label={`Show ${pin.title} on the map`}
                      >
                        <span
                          className="mt-[7px] h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: categoryColor('fefw', pin.classification) }}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className={`block text-[13px] leading-snug ${done ? 'text-faint line-through decoration-faint/50' : 'text-ivory/95'}`}>
                            {pin.title}
                          </span>
                          <span className="mt-0.5 block text-[11.5px] leading-snug text-faint">
                            {pin.classification}
                            {pin.region ? ` · ${pin.region}` : ''}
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

export function FefwPage() {
  const { data, loading, error, reload } = useJson<FefwData>('data/fefw.json');
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const tab = rawTab && TABS.includes(rawTab) ? rawTab : 'map';

  const setTab = (next: string) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'map') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  if (!data) {
    return error ? <DataError message={error} onRetry={reload} /> : <DataLoading label="Fortune's Weave · Dagda" />;
  }

  return (
    <>
      <GamePageHeader
        summary={summary}
        lede="Five route maps with 1,309 pins and 178 requests, each with the chapter and deadline for every route."
        stats={[
          { label: 'Map pins', value: formatNumber(data.pins.length) },
          { label: 'Requests', value: formatNumber(data.quests.length) },
          { label: 'Conflicts', value: formatNumber(data.contradictions.length) },
          { label: 'Game8 errors', value: formatNumber(data.game8DataDefects.length) },
        ]}
      />
      <GameTabs
        label="Fortune's Weave sections"
        accent={summary.accent}
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'map', label: 'Map and pins', count: data.pins.length },
          { id: 'atlas', label: 'Atlas', count: dagda.places.length },
          { id: 'archive', label: 'Image archive', count: dagda.plates.length },
          { id: 'requests', label: 'Requests', count: data.quests.length },
          { id: 'contradictions', label: 'Conflicts', count: data.contradictions.length },
        ]}
      />
      {tab === 'map' && <MapPanel data={data} />}
      {tab === 'atlas' && <DagdaAtlas />}
      {tab === 'archive' && <DagdaArchive />}
      {tab === 'requests' && <RequestsPanel data={data} />}
      {tab === 'contradictions' && <ContradictionsPanel data={data} />}
      {loading && (
        <p className="sr-only" role="status">
          Refreshing dataset
        </p>
      )}
    </>
  );
}
