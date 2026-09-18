import { readdir } from 'node:fs/promises';
import path from 'node:path';

const TILE_SIZE = 256;
const DEFAULT_GRID_DEGREES = 4;

function worldPixelsToLatLon(x, y, zoom) {
  const scale = TILE_SIZE * (2 ** zoom);
  const longitude = (x / scale * 360) - 180;
  const mercator = Math.PI * (1 - (2 * y / scale));
  const latitude = Math.atan(Math.sinh(mercator)) * 180 / Math.PI;
  return { latitude, longitude };
}

function binCentre(value, minimum, size) {
  return Math.floor((value - minimum) / size) * size + minimum + (size / 2);
}

async function collectViewportKeys(directory, keys) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }

  await Promise.all(entries.map(async (entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectViewportKeys(entryPath, keys);
    if (!entry.isFile() || !entry.name.endsWith('.png')) return;

    const relative = path.relative(directory.split(`${path.sep}viewport${path.sep}`)[0] + `${path.sep}viewport`, entryPath);
    const parts = relative.split(path.sep);
    if (parts.length !== 5) return;
    const [version, mode, zoomText, xText, yFile] = parts;
    const yText = yFile.slice(0, -4);
    const zoom = Number(zoomText);
    const x = Number(xText);
    const y = Number(yText);
    if (!version || !['standard', 'wide'].includes(mode) ||
        ![zoom, x, y].every(Number.isInteger) || zoom < 0 || zoom > 14) return;
    const scale = TILE_SIZE * (2 ** zoom);
    if (x < 0 || x > scale || y < 0 || y > scale) return;
    keys.set(`${zoom}/${x}/${y}`, { zoom, x, y });
  }));
}

export async function locationDensitySnapshot(cacheDir, options = {}) {
  const gridDegrees = options.gridDegrees || DEFAULT_GRID_DEGREES;
  const keys = new Map();
  await collectViewportKeys(path.join(cacheDir, 'viewport'), keys);

  const cells = new Map();
  for (const location of keys.values()) {
    const { latitude, longitude } = worldPixelsToLatLon(location.x, location.y, location.zoom);
    const cellLongitude = binCentre(longitude, -180, gridDegrees);
    const cellLatitude = binCentre(latitude, -90, gridDegrees);
    const key = `${cellLongitude}/${cellLatitude}`;
    const cell = cells.get(key) || { longitude: cellLongitude, latitude: cellLatitude, count: 0 };
    cell.count += 1;
    cells.set(key, cell);
  }

  return {
    generatedAt: new Date().toISOString(),
    gridDegrees,
    distinctLocations: keys.size,
    cells: [...cells.values()].sort((a, b) => b.count - a.count || a.longitude - b.longitude)
  };
}

export class DashboardData {
  constructor({ metrics, cacheDir, locationCacheMs = 60_000 }) {
    this.metrics = metrics;
    this.cacheDir = cacheDir;
    this.locationCacheMs = locationCacheMs;
    this.cachedLocations = null;
  }

  async locations() {
    if (this.cachedLocations && Date.now() - this.cachedLocations.loadedAt < this.locationCacheMs) {
      return this.cachedLocations.value;
    }
    const value = await locationDensitySnapshot(this.cacheDir);
    this.cachedLocations = { loadedAt: Date.now(), value };
    return value;
  }

  async snapshot() {
    const [metrics, locations] = await Promise.all([
      this.metrics.snapshot(),
      this.locations()
    ]);
    return { generatedAt: new Date().toISOString(), metrics, locations };
  }
}
