# Game Maps — A Companion Atlas

Interactive Game8 maps, side-quest ledgers and a hunt board for three RPGs, built as one editorial cartographer's atlas:

- **Fire Emblem: Fortune's Weave** — Dagda, five route maps, 1,309 pins, 178 requests and paralogues
- **Final Fantasy Resonance** — Lapis, 170 pins, 33 sub quests and character side quests matched to pins
- **Final Fantasy XVI** — Valisthea, five region plates, 32 Notorious Marks synced to their pins, 87 side quests

**Live site:** <https://priestkos.github.io/game-maps/>

## Save or restore progress

Open **Progress → Export progress** to download a JSON backup. Your marks stay in this browser, under `game-maps:progress:v1` in `localStorage`. They do not sync across devices.

- **Import file** shows the current and incoming totals before you decide. Confirming replaces all three games. Missing lists clear their marks, and an empty backup clears everything. Export first if you might want to go back.
- Version 1 exports and older lists such as `{"ff16":{"hunts":["1"]}}` work. Each list must contain IDs as strings. A malformed list stops the whole import. Loading or importing either half of a linked FFXVI hunt restores both the hunt and its pin.
- Tabs share changes using Web Locks and storage events. If another tab changes progress while you review a reset or import, check the updated list and try again. A reset or import also blocks pending edits from the old list.
- **If you see a save warning, export before leaving.** If storage is blocked, full or unreadable, or Web Locks are unavailable, new marks stay in that tab only. The atlas won’t replace the list with a reset or import in that mode.

---

## What is in the atlas

| Page | What it does |
| --- | --- |
| `/` | The index: three map plates with real pin previews, live progress from `localStorage`, and a summary of the audit. |
| `/fefw` | Map & pins (5 route tabs, 17 pin types), the 178-request ledger (type, route, chapter/timing, part, completion, per-route deadline table, rewards, data notes), and 16 contradictions + 6 Game8 data defects. |
| `/ffr` | Lapis map & pins; the 33-quest ledger with **Locate on map** (pans to the matched pin and opens its popup); 14 contradictions. |
| `/ff16` | Five region plates; **Hunt board** for 32 Notorious Marks (rank, region, defeated status, rewards, unlock) synced 1:1 with the map's Notorious Mark pins; 87 side quests (76 base + 11 The Rising Tide); 19 contradictions. |
| `/sources` | The full audit: all 49 cross-source disagreements, 6 Game8 data defects, every primary and secondary source, and the unresolved questions. |

Progress is saved per game as three sets: map pins, quests/requests, and hunts. In FFXVI a Notorious Mark exists in two records (its map pin and its hunt board row); checking either one updates both, and the progress tally counts both records.

## Design

An editorial cartographer's atlas rather than a generic dashboard:

- **Ground:** obsidian slate (`#0D1015`, `#141922`, `#1A212D`), antique brass (`#D4AF6A`, `#A98646`), parchment ivory ink (`#EDE6D6`).
- **Game accents:** crimson for Fortune's Weave, sapphire for Resonance, ember for Final Fantasy XVI.
- **Type:** `Cinzel` for display, `Plus Jakarta Sans` for UI text, `JetBrains Mono` for coordinates, counters and stats. Fonts are bundled through `@fontsource/*`, so they do not depend on a third-party request at runtime.
- **Details:** 1px hairlines, a faint cartographic grid on mastheads, hand-drawn compass rose and per-game emblems, corner ticks on the map frame, mineral pigments for pin types. No gradients, neon, glass panels or emoji.
- **Responsive:** desktop is a sticky split map + scrolling sidebar; phones get a stacked map (54vh) above the pin panel with horizontally scrollable tab rows.

## Coordinate alignment

Game8's interactive map bundle was read directly to confirm how it plots pins (the `crs: L.CRS.Simple` viewer, bounds and marker helpers). The exact convention:

- Game8 stores each pin as `"lat,lng"` in a **256-unit square**.
- Its Leaflet viewer maps each plate to `[[0, 0], [187.5, 187.5]]` with `CRS.Simple`, and plots markers at `[first × 187.5 / 256, second × 187.5 / 256]`.
- So the **first number is the vertical distance up from the bottom** of the plate and the **second is the horizontal distance from the left** — not `[x, y]` from the top-left.

`scripts/prepare-data.mjs` keeps `x` (horizontal) and `y` (vertical from bottom) in the original 0–256 space and also precomputes `lat` / `lng` in Leaflet world units. `MAP_UNITS` and `PLATE_BOUNDS` live in `src/lib/map.ts`. The map component places `L.imageOverlay(image, [[0,0],[187.5,187.5]])` and markers at `[pin.lat, pin.lng]`.

This was checked against labelled landmarks on the Dagda plate: the Temple of the Diadem pin lands at `(3026, 1906)` on the 4948px image, on the drawn temple icon, and Yaaman at `(2853, 2022)` on its landmark. `npm run verify` also asserts every pin's `lat`/`lng` equals its raw coordinate scaled by `187.5 / 256`, and that all pins are inside bounds.

## Data and sources

- **Map imagery, pins, coordinates:** Game8 interactive maps — 7 plates downloaded into `public/maps/`.
- **Fire Emblem: Fortune's Weave:** Game8 quest list + 158 quest pages + paralogue/perform lists, checked against Fire Emblem Wiki, Serenes Forest, RPG Site, Polygon, SRPG Guides and Anna's Notebook. 178 requests (including 9 paralogues), 16 contradictions, 6 Game8 data defects.
- **Final Fantasy Resonance:** Game8 sub-quest and character-side-quest lists plus the Lapis map JSON (170 pins), checked against RPG Site, Fextralife, ffresonance.wiki, PowerPyx and IGN. All 33 quests resolve to a Lapis pin. 14 contradictions.
- **Final Fantasy XVI:** Game8 Notorious Marks list, side-quest list, individual pages and the Valisthea map JSON (180 pins), checked against PowerPyx, RPG Site, Push Square, Final Fantasy Wiki (Fandom) and TrueTrophies. 32 hunts, 87 side quests, 19 contradictions.

Every pin, quest and hunt record links to its Game8 page. Secondary source links appear beside each contradiction. The audit data lives in `research/*_data.json`; the site serves normalized copies in `public/data/`.

### Contradiction policy

Game8 is the base dataset because it is the only source with coordinates for every map. When a secondary source disagrees, both readings are shown side by side with a link, and the tracker keeps Game8's value unless the note says otherwise. Game8's own data defects (for example, mislabelled route letters in its Fortune's Weave chapter strings) are flagged separately and the per-route columns are used instead. Nothing is silently averaged or dropped.

## Stack

- Vite 8, React 19, TypeScript, Tailwind CSS 4 (`@tailwindcss/vite`)
- Leaflet 1.9 (plain `L.map`, no plugin layer)
- React Router 7 with **`HashRouter`** — GitHub Pages can serve deep links and refreshed tabs without 404s (`#/ff16?tab=hunts`)
- `base: '/game-maps/'` in `vite.config.ts`; local map images and JSON are always resolved with `import.meta.env.BASE_URL`
- Per-game JSON payloads are lazy-loaded from `public/data/` after the page shell renders; the landing page imports only a small manifest.

## Project layout

```
scripts/
  prepare-data.mjs     raw-data + research -> public/data/*.json + src/data/manifest.json
  make-thumbs.py       WebP previews for the landing cards and hero plate (Pillow)
  verify-build.mjs     post-build checks (payloads, plates, coordinate bounds, cross-references)
public/
  maps/                seven full-resolution plates (+ thumbs/ for card previews)
  data/                fefw.json, ffr.json, ff16.json, sources.json (generated, committed)
research/
  fefw_data.json       cross-verified Fortune's Weave dataset + contradiction report
  ffr_data.json        cross-verified Resonance dataset + contradiction report
  ff16_data.json       cross-verified Notorious Marks + side quests
  sources/             cached evidence used by the research pass
src/
  pages/               LandingPage, FefwPage, FfrPage, Ff16Page, SourcesPage
  components/          MapCanvas, ProgressDialog, GameHeader, Contradictions, Brand, ui
  context/             ProgressContext (localStorage, export/import/reset, pin-hunt sync)
  lib/                 map constants, palette, progress serialization
  data/manifest.json   landing manifest (generated)
  data/huntPins.json   FFXVI hunt IDs and matching pins (generated)
.github/workflows/deploy.yml
```

## Commands

```bash
node --test --test-isolation=none tests/*.test.mjs  # Node 26, no install needed
npm install
npm run dev        # Vite dev server at http://localhost:5173/game-maps/
npm run build      # tsc --noEmit && vite build
npm run preview    # serve dist/ at http://localhost:4173/game-maps/
npm run typecheck  # tsc --noEmit
npm run verify     # checks the built dist/ (run after build)
npm run data       # regenerate public/data, manifest and hunt pins from raw-data/ and research/
npm run thumbs     # regenerate public/maps/thumbs WebP previews (needs Python + Pillow)
```

`npm run data` needs `raw-data/*_map.json` (Game8 map dumps) and `research/*_data.json`. `raw-data/` is deliberately gitignored; `public/data/` is committed so the site builds without it. `npm run verify` also expects `npm run build` to have run first.

### Deploying

`.github/workflows/deploy.yml` builds, verifies and publishes `dist/` on every push to `main` using `actions/configure-pages`, `actions/upload-pages-artifact` and `actions/deploy-pages`. In the repository settings, **Pages → Source** must be set to **GitHub Actions**. `npm run data` is not run in CI because `raw-data/` is not in the repository; the normalized payloads are committed.

## Attribution

Map plates, pin coordinates and the base quest/hunt lists are the work of [Game8](https://game8.co) and its contributors. Quest, hunt and reward data were cross-checked against the secondary sources named on each record and on `/sources`. This is an unofficial fan reference and is not affiliated with Game8, Nintendo, Intelligent Systems or Square Enix. No datamined or first-party data was used.