import { useEffect, useRef, useState } from 'react';
import * as L from 'leaflet';
import type { GameId, Pin } from '../types';
import { categoryColor } from '../lib/palette';
import { MAP_UNITS, PLATE_BOUNDS, mapImageUrl } from '../lib/map';

export interface MapFocus {
  pinId: string;
  nonce: number;
}

interface MapCanvasProps {
  game: GameId;
  image: string;
  areaTitle: string;
  pins: Pin[];
  markerIcons?: ReadonlyMap<string, { icon: string }>;
  doneIds: Set<string>;
  onTogglePin: (pin: Pin) => void;
  focus: MapFocus | null;
  /** For Resonance: quest names by id, so a town pin can open its quests. */
  questLookup?: Record<string, string>;
  onOpenQuest?: (questId: string) => void;
  /** For FFXVI: jump from a Notorious Mark pin to its hunt board row. */
  onOpenHunt?: (huntId: number) => void;
}

const toggleLabels = (game: GameId, pin: Pin): [string, string] => {
  if (game === 'ff16' && pin.huntId != null) return ['Mark as defeated', 'Defeated · undo'];
  if (game === 'ff16') return ['Mark as acquired', 'Acquired · undo'];
  return ['Mark as found', 'Found · undo'];
};

export function MapCanvas({
  game,
  image,
  areaTitle,
  pins,
  markerIcons,
  doneIds,
  onTogglePin,
  focus,
  questLookup,
  onOpenQuest,
  onOpenHunt,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayRef = useRef<L.ImageOverlay | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markerByIdRef = useRef<Map<string, L.Marker>>(new Map());
  const openPinIdRef = useRef<string | null>(null);

  const pinsRef = useRef(pins);
  const doneRef = useRef(doneIds);
  const toggleRef = useRef(onTogglePin);
  const questLookupRef = useRef(questLookup);
  const openQuestRef = useRef(onOpenQuest);
  const openHuntRef = useRef(onOpenHunt);
  const imageRef = useRef(image);
  const firstOverlay = useRef(true);

  const [imageStatus, setImageStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  pinsRef.current = pins;
  doneRef.current = doneIds;
  toggleRef.current = onTogglePin;
  questLookupRef.current = questLookup;
  openQuestRef.current = onOpenQuest;
  openHuntRef.current = onOpenHunt;
  imageRef.current = image;

  /** Build the popup as real DOM so every value is inserted as text, not markup. */
  const buildPopup = (pin: Pin, marker: L.Marker): HTMLElement => {
    const root = document.createElement('div');
    const wasDone = doneRef.current.has(pin.id);

    const kicker = document.createElement('div');
    kicker.className = 'popup-kicker';
    const dot = document.createElement('span');
    dot.className = 'popup-dot';
    dot.style.backgroundColor = categoryColor(game, pin.classification);
    kicker.appendChild(dot);
    const descriptor = [pin.classification];
    if (pin.rank) descriptor.push(`Rank ${pin.rank}`);
    if (pin.region) descriptor.push(pin.region);
    else if (pin.area) descriptor.push(pin.area);
    kicker.appendChild(document.createTextNode(descriptor.join(' · ')));
    root.appendChild(kicker);

    const title = document.createElement('h3');
    title.className = 'popup-title';
    title.textContent = pin.title;
    root.appendChild(title);

    if (pin.description) {
      const desc = document.createElement('p');
      desc.className = 'popup-desc';
      desc.textContent = pin.description;
      root.appendChild(desc);
    }

    for (const fact of pin.facts ?? []) {
      const row = document.createElement('p');
      row.className = 'popup-desc';
      const label = document.createElement('strong');
      label.textContent = `${fact.label}: `;
      row.append(label, fact.value);
      root.appendChild(row);
    }

    const coords = document.createElement('p');
    coords.className = 'popup-coords';
    coords.textContent = `Map position ${pin.x.toFixed(2)}, ${pin.y.toFixed(2)}`;
    root.appendChild(coords);

    const [labelOpen, labelDone] = toggleLabels(game, pin);
    const action = document.createElement('button');
    action.type = 'button';
    action.className = `popup-action${wasDone ? ' is-done' : ''}`;
    action.textContent = wasDone ? labelDone : labelOpen;
    action.setAttribute('aria-pressed', String(wasDone));
    action.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const nowDone = !action.classList.contains('is-done');
      toggleRef.current(pin);
      action.classList.toggle('is-done', nowDone);
      action.textContent = nowDone ? labelDone : labelOpen;
      action.setAttribute('aria-pressed', String(nowDone));
      marker.getElement()?.querySelector('.atlas-pin')?.classList.toggle('is-done', nowDone);
    });
    root.appendChild(action);

    if (game === 'ff16' && pin.huntId != null && openHuntRef.current) {
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'popup-link';
      link.textContent = 'Open in hunt board';
      link.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        marker.closePopup();
        openHuntRef.current?.(pin.huntId as number);
      });
      root.appendChild(link);
    }

    if (game === 'ffr' && pin.questIds?.length && questLookupRef.current && openQuestRef.current) {
      const wrap = document.createElement('div');
      wrap.className = 'popup-quests';
      const heading = document.createElement('div');
      heading.className = 'popup-kicker';
      heading.textContent = pin.questIds.length > 1 ? 'Quests at this pin' : 'Quest at this pin';
      heading.style.paddingRight = '0';
      wrap.appendChild(heading);
      for (const questId of pin.questIds) {
        const name = questLookupRef.current[questId];
        if (!name) continue;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = name;
        btn.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          marker.closePopup();
          openQuestRef.current?.(questId);
        });
        wrap.appendChild(btn);
      }
      root.appendChild(wrap);
    }

    return root;
  };

  // Create the Leaflet map once.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const map = L.map(container, {
      crs: L.CRS.Simple,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      minZoom: -0.5,
      maxZoom: 5,
      // Slack around the plate so Leaflet can pan a popup at any edge fully
      // into view at the initial (fully zoomed-out) scale.
      maxBounds: [
        [-120, -120],
        [MAP_UNITS + 120, MAP_UNITS + 120],
      ],
      maxBoundsViscosity: 0.5,
      attributionControl: false,
      zoomControl: false,
      wheelPxPerZoomLevel: 110,
      closePopupOnClick: true,
    });
    L.control.zoom({ position: 'topleft' }).addTo(map);
    map.fitBounds(PLATE_BOUNDS, { padding: [0, 0], animate: false });

    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layer;
    markerByIdRef.current = new Map();

    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
      markersLayerRef.current = null;
      markerByIdRef.current = new Map();
    };
  }, []);

  // Swap the map plate when the area changes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (overlayRef.current) {
      map.removeLayer(overlayRef.current);
      overlayRef.current = null;
    }
    setImageStatus('loading');
    const overlay = L.imageOverlay(mapImageUrl(image), PLATE_BOUNDS, {
      interactive: false,
      className: `atlas-plate-image${game === 'ff16' ? ' is-dark' : ''}`,
      alt: `${areaTitle} map`,
      zIndex: 1,
    });
    overlay.on('load', () => setImageStatus('ready'));
    overlay.on('error', () => setImageStatus('error'));
    overlay.addTo(map);
    overlayRef.current = overlay;

    if (firstOverlay.current) {
      firstOverlay.current = false;
    } else {
      map.closePopup();
      map.fitBounds(PLATE_BOUNDS, { padding: [0, 0], animate: false });
    }

    return () => {
      // The next effect run or unmount removes the overlay; keep this cleanup
      // safe when the map is being torn down.
      if (mapRef.current && mapRef.current.hasLayer(overlay)) {
        mapRef.current.removeLayer(overlay);
      }
      if (overlayRef.current === overlay) overlayRef.current = null;
    };
  }, [image, game]);

  // Rebuild markers whenever the filtered pin set changes.
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    markerByIdRef.current = new Map();
    openPinIdRef.current = null;

    for (const pin of pins) {
      const done = doneRef.current.has(pin.id);
      const colour = categoryColor(game, pin.classification);
      const icon = markerIcons?.get(pin.classification)?.icon;
      const size = icon ? 22 : game === 'fefw' ? 14 : 11;
      const point = document.createElement('span');
      point.className = `atlas-pin${done ? ' is-done' : ''}`;
      point.style.backgroundColor = colour;
      point.style.width = point.style.height = `${size}px`;
      if (icon) {
        const img = document.createElement('img');
        img.src = mapImageUrl(`dagda/${icon}`);
        img.alt = '';
        img.style.width = img.style.height = '100%';
        point.appendChild(img);
      }
      const marker = L.marker([pin.lat, pin.lng], {
        icon: L.divIcon({
          className: 'atlas-pin-wrap',
          html: point,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          popupAnchor: [0, -8],
        }),
        keyboard: true,
        title: pin.title,
        riseOnHover: true,
        riseOffset: 400,
      });
      marker.bindPopup(() => buildPopup(pin, marker), {
        className: 'atlas-popup',
        maxWidth: 320,
        minWidth: 240,
        autoPanPadding: [28, 28],
        closeButton: true,
      });
      marker.on('popupopen', () => {
        openPinIdRef.current = pin.id;
        marker.getElement()?.querySelector('.atlas-pin')?.classList.add('is-active');
      });
      marker.on('popupclose', () => {
        if (openPinIdRef.current === pin.id) openPinIdRef.current = null;
        marker.getElement()?.querySelector('.atlas-pin')?.classList.remove('is-active');
      });
      marker.addTo(layer);
      markerByIdRef.current.set(pin.id, marker);
    }
    // buildPopup reads refs, so only the pin list, game and colour function matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pins, game, markerIcons]);

  // Reflect check-off state on markers and on an open popup.
  useEffect(() => {
    for (const [id, marker] of markerByIdRef.current) {
      marker.getElement()?.querySelector('.atlas-pin')?.classList.toggle('is-done', doneIds.has(id));
    }
    const openId = openPinIdRef.current;
    if (openId) {
      const pin = pinsRef.current.find((p) => p.id === openId);
      const button = containerRef.current?.querySelector('.atlas-popup .popup-action') as HTMLButtonElement | null;
      if (pin && button) {
        const done = doneIds.has(openId);
        const [labelOpen, labelDone] = toggleLabels(game, pin);
        button.classList.toggle('is-done', done);
        button.textContent = done ? labelDone : labelOpen;
        button.setAttribute('aria-pressed', String(done));
      }
    }
  }, [doneIds, game]);

  // Pan to a located pin and open its popup. Retries briefly while markers mount.
  useEffect(() => {
    if (!focus) return;
    let cancelled = false;
    let tries = 0;
    let timer = 0;

    const attempt = () => {
      if (cancelled) return;
      const map = mapRef.current;
      const marker = markerByIdRef.current.get(focus.pinId);
      if (!map) return;
      if (!marker) {
        if (tries < 10) {
          tries += 1;
          timer = window.setTimeout(attempt, 70);
        }
        return;
      }
      map.closePopup();
      const targetZoom = Math.max(map.getZoom(), 2.5);
      map.setView(marker.getLatLng(), targetZoom, { animate: true, duration: 0.35 });
      window.setTimeout(() => {
        if (!cancelled) marker.openPopup();
      }, 180);
    };
    attempt();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [focus]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-abyss">
      <div
        ref={containerRef}
        className="atlas-map absolute inset-0 z-0"
        role="application"
        aria-label={`Interactive map of ${areaTitle} with ${pins.length} pins`}
      />

      {imageStatus === 'loading' && (
        <div className="pointer-events-none absolute inset-0 z-[850] flex items-center justify-center">
          <span className="rounded-[4px] border border-line bg-obsidian/90 px-4 py-2 text-[12px] text-brass">
            Loading the {areaTitle} map...
          </span>
        </div>
      )}
      {imageStatus === 'error' && (
        <div className="pointer-events-none absolute inset-0 z-[850] flex items-center justify-center px-6">
          <span className="rounded-[4px] border border-[#6B3F36] bg-obsidian/95 px-4 py-2 text-center text-[12px] text-[#E19685]">
            Could not load the {areaTitle} map. Check your connection and reload.
          </span>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2.5 right-3 z-[860] hidden text-[11px] text-mist/80 sm:block">
        Map © Game8
      </div>
    </div>
  );
}
