import { useEffect, useMemo, useRef, useState } from 'react';
import * as L from 'leaflet';
import { Link } from 'react-router-dom';
import dagda from '../data/dagda.json';
import { mapImageUrl } from '../lib/map';
import { SearchField } from './ui';

const { places, plates, realms } = dagda;
type Place = typeof places[number];
const chart = plates.find(p => p.src === 'atlas-dagda.webp')!;
const image = (file: string) => mapImageUrl(file === 'game8-world.webp' ? 'fefw-dagda.jpg' : `dagda/${file}`);
const kinds = [['', 'All'], ['regions', 'Regions'], ['towns', 'Towns'], ['beyond', 'Lands & seas']];
const bounds = L.latLngBounds([0, 0], [75, 100]);
const position = (p: Place) => L.latLng((100 - p.yPct) * .75, p.xPct);

function symbol(p: Place) {
  const el = document.createElement('span');
  el.className = `dagda-point point-${p.cat}`;
  el.style.backgroundColor = p.color;
  if (p.cat === 'base') el.textContent = '★';
  return el;
}

export function DagdaAtlas() {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const [query, search] = useState('');
  const [kind, filter] = useState('');
  const [realm, restrict] = useState('');
  const [selected, select] = useState<Place>();
  const results = useMemo(() => places.filter(p => (!kind || kind === p.kindGroup) && (!realm || realm === p.realm) &&
    [p.name, p.label, p.region, p.realmName, p.epithet, p.description, p.summary].join(' ').toLowerCase().includes(query.trim().toLowerCase())), [query, kind, realm]);

  useEffect(() => {
    const m = L.map(container.current!, { crs: L.CRS.Simple, attributionControl: false, zoomSnap: .1, minZoom: 0, maxZoom: 7, zoomAnimation: false });
    map.current = m;
    L.imageOverlay(image(chart.src), bounds, { alt: chart.alt }).addTo(m);
    m.fitBounds(bounds);
    const observer = new ResizeObserver(() => { m.invalidateSize(); });
    observer.observe(container.current!);
    return () => { observer.disconnect(); m.remove(); map.current = null; };
  }, []);

  function locate(p: Place) {
    select(p);
    const m = map.current!;
    m.setView(position(p), Math.max(m.getZoom(), 4), { animate: false });
    if (window.innerWidth < 1024) container.current?.scrollIntoView({ block: 'center' });
  }

  useEffect(() => {
    const layer = L.layerGroup().addTo(map.current!);
    for (const p of results) {
      const label = document.createElement('span');
      label.textContent = p.name;
      const size = p.cat === 'base' ? 22 : p.cat === 'region' ? 18 : 14;
      const icon = L.divIcon({ className: `dagda-marker${selected === p ? ' chosen' : ''}`, html: symbol(p), iconSize: [size, size] });
      L.marker(position(p), { icon, title: `${p.name} · ${p.label}`, riseOnHover: true, zIndexOffset: selected === p ? 1000 : 0 })
        .bindTooltip(label, { direction: 'top', permanent: selected === p, offset: [0,-10] })
        .on('click', () => locate(p)).addTo(layer);
    }
    return () => { layer.remove(); };
  }, [results, selected]);

  function reset() {
    search(''); filter(''); restrict(''); select(undefined); map.current?.fitBounds(bounds);
  }
  return <section id="panel-atlas" role="tabpanel" aria-labelledby="tab-atlas" className="grid lg:grid-cols-[minmax(0,1fr)_380px]">
    <div className="min-w-0 bg-abyss">
      <div ref={container} aria-label="Dagda & surrounding lands" className="atlas-map relative z-0 h-[48svh] min-h-72 lg:h-[70svh]" />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-line px-5 py-3 text-xs text-mist">
        <span>◆ Region</span><span>● Town by realm</span><span>★ Capital</span><span>■ Land or sea</span>
        <a className="ml-auto text-brasslight" href={chart.sourceUrl} target="_blank" rel="noreferrer">Itemaps ↗</a>
      </div>
    </div>
    <aside className="flex min-w-0 flex-col border-l border-line bg-panel lg:h-[calc(70svh+48px)] lg:overflow-auto">
      {selected && <article className="border-b border-line p-5 text-sm text-mist">
        <button className="float-right text-xs text-brasslight" onClick={() => select(undefined)}>Close</button>
        <p className="kicker">{selected.label}</p><h2 className="mt-1 text-xl text-ivory">{selected.name}</h2>
        <p style={{ color: realms.find(r => r.id === selected.realm)?.soft }}>{selected.realmName}</p>
        {selected.epithet && <p className="mt-2 italic">{selected.epithet}</p>}
        <p className="mt-2 leading-relaxed">{selected.description}</p>
        {selected.facts.map(f => <div key={f.label} className="mt-2"><span className="text-faint">{f.label}: </span>{f.value.split(', ').map((v,i) => {
          const target = places.find(x => x.name === v);
          return <span key={v}>{i > 0 && ', '}{target ? <button className="text-brasslight underline" onClick={() => { reset(); locate(target); }}>{v}</button> : v}</span>;
        })}</div>)}
      </article>}
      <div className="p-5">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-ivory">Dagda & surrounding lands</h2><button className="text-xs text-brasslight" onClick={reset}>Reset</button></div>
        <SearchField value={query} label="Search atlas" placeholder="Search places" onChange={v => { search(v); select(undefined); }} />
        <div className="my-3 flex flex-wrap gap-2">{kinds.map(([id, label]) => <button key={id} aria-pressed={kind === id} className="rounded border border-line px-2 py-1.5 text-xs text-mist aria-pressed:border-brass aria-pressed:text-brasslight" onClick={() => { filter(id); select(undefined); }}>{label}</button>)}</div>
        <select aria-label="Realm" className="w-full rounded border border-line bg-obsidian p-2 text-sm text-ivory" value={realm} onChange={e => { restrict(e.target.value); select(undefined); }}>
          <option value="">All realms</option>{realms.map(r => <option value={r.id} key={r.id}>{r.name}</option>)}
        </select>
        <p className="mt-4 font-mono text-xs text-faint" role="status">{results.length} places</p>
      </div>
      <ul className="min-h-40 flex-1 overflow-y-auto">{results.map(p => <li key={p.id}>
        <button onClick={() => { locate(p); container.current?.parentElement?.nextElementSibling?.scrollTo(0,0); }} aria-pressed={selected === p} className="flex w-full items-center gap-3 border-t border-line px-5 py-3 text-left text-sm text-ivory hover:bg-white/5 aria-pressed:bg-white/10">
          <span style={{ color: p.color }}>{p.cat === 'region' ? '◆' : p.cat === 'base' ? '★' : p.cat === 'town' ? '●' : '■'}</span>{p.name}<small className="ml-auto text-faint">{p.region && p.region !== p.name ? p.region : p.label}</small>
        </button></li>)}</ul>
    </aside>
  </section>;
}

export function DagdaArchive() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const plate = plates[index];
  const move = (step: number) => setIndex(i => (i + step + plates.length) % plates.length);
  return <section id="panel-archive" role="tabpanel" aria-labelledby="tab-archive" className="mx-auto max-w-[1600px] px-4 py-7 sm:px-6 lg:px-10">
    <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">{plates.map((p,i) => <article key={p.src}>
      <button className="group w-full text-left" aria-haspopup="dialog" onClick={() => { setIndex(i); dialog.current?.showModal(); }}>
        <img loading="lazy" src={image('thumb-' + p.src)} alt={p.alt} className="aspect-[16/10] w-full bg-abyss object-contain ring-1 ring-line group-hover:ring-brass" />
        <span className="kicker mt-4 block">{p.tag}</span><h2 className="mt-1 text-lg text-ivory group-hover:text-brasslight">{p.title}</h2>
      </button>
      <p className="my-2 text-sm leading-relaxed text-mist">{p.desc}</p>
      <a className="text-xs text-brasslight underline" href={p.sourceUrl} target="_blank" rel="noreferrer">{p.sourceName} ↗</a>
      {p === chart && <Link className="ml-4 text-xs text-ivory" to="?tab=atlas">Open atlas →</Link>}
    </article>)}</div>
    <footer className="mt-8 border-t border-line py-5 text-sm leading-relaxed text-mist">
      <a href={dagda.reference} target="_blank" rel="noreferrer" className="text-brasslight">Dagda — The Fortune's Weave Atlas ↗</a>
      <p>Map pin lists and coordinates: Game8 and Itemaps. Context: Fire Emblem Wiki, The Games Wiki and Fortune's Weave guide.</p>
      <p>Fire Emblem: Fortune's Weave and its artwork belong to Nintendo / Intelligent Systems. This is an unofficial, non-commercial fan atlas.</p>
    </footer>
    <dialog ref={dialog} aria-labelledby="plate-title" className="m-auto w-[96vw] max-w-[1500px] border border-line bg-obsidian p-4 text-ivory backdrop:bg-black/85" onKeyDown={e => {
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'ArrowRight') move(1);
    }}>
      <div className="mb-3 flex items-center justify-between gap-3"><h2 id="plate-title">{plate.title}</h2><button className="btn" onClick={() => dialog.current?.close()}>Close</button></div>
      <a href={image(plate.src)} target="_blank" rel="noreferrer" title="Open full-size image"><img loading="lazy" src={image(plate.src)} alt={plate.alt} className="h-[65svh] w-full cursor-zoom-in object-contain" /></a>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm"><button className="btn" onClick={() => move(-1)}>← Previous</button><a className="text-brasslight" href={plate.sourceUrl} target="_blank" rel="noreferrer">{plate.sourceName} ↗</a><button className="btn" onClick={() => move(1)}>Next →</button></div>
    </dialog>
  </section>;
}
