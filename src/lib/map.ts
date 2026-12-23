/**
 * Game8's Leaflet viewer uses CRS.Simple with the plate mapped to
 * [[0, 0], [187.5, 187.5]] and pins read as "lat,lng" in a 256-unit square.
 * The first value is the distance up from the BOTTOM of the plate; the second
 * is the distance from the LEFT. `prepare-data.mjs` precomputes `lat`/`lng`
 * in these world units so Leaflet can consume them directly.
 */
export const MAP_UNITS = 187.5;
export const COORD_SPACE = 256;

export const PLATE_BOUNDS: [[number, number], [number, number]] = [
  [0, 0],
  [MAP_UNITS, MAP_UNITS],
];

export const assetUrl = (relativePath: string) => `${import.meta.env.BASE_URL}${relativePath}`;

export const mapImageUrl = (imageFile: string) => assetUrl(`maps/${imageFile}`);

export const formatCoord = (lat: number, lng: number) => `${lat.toFixed(2)} · ${lng.toFixed(2)}`;

const numberFormatter = new Intl.NumberFormat('en-US');

export const formatNumber = (value: number | null | undefined) =>
  value == null ? '—' : numberFormatter.format(value);
