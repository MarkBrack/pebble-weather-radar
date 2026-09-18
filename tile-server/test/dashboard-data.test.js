import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { locationDensitySnapshot } from '../src/dashboard-data.js';

async function addViewport(cacheDir, version, mode, zoom, x, y) {
  const directory = path.join(cacheDir, 'viewport', version, mode, String(zoom), String(x));
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, `${y}.png`), 'png');
}

test('location density deduplicates modes and groups centres into privacy cells', async () => {
  const cacheDir = await mkdtemp(path.join(os.tmpdir(), 'pebble-dashboard-test-'));
  await addViewport(cacheDir, 'v2', 'wide', 8, 32768, 21811);
  await addViewport(cacheDir, 'v2', 'standard', 8, 32768, 21811);
  await addViewport(cacheDir, 'v2', 'wide', 8, 33132, 21811);

  const snapshot = await locationDensitySnapshot(cacheDir, { gridDegrees: 4 });
  assert.equal(snapshot.distinctLocations, 2);
  assert.equal(snapshot.gridDegrees, 4);
  assert.equal(snapshot.cells.reduce((sum, cell) => sum + cell.count, 0), 2);
  assert.ok(snapshot.cells.every((cell) => cell.longitude % 4 === 2));
  assert.ok(snapshot.cells.every((cell) => cell.latitude % 4 === 0));
});

test('location density returns an empty snapshot when no viewport cache exists', async () => {
  const cacheDir = await mkdtemp(path.join(os.tmpdir(), 'pebble-dashboard-empty-test-'));
  const snapshot = await locationDensitySnapshot(cacheDir);
  assert.equal(snapshot.distinctLocations, 0);
  assert.deepEqual(snapshot.cells, []);
});
