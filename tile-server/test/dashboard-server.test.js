import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createDashboardHandler } from '../src/dashboard-server.js';

const emptyMetrics = {
  version: 1,
  firstRecordedAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
  totals: {
    viewportRequests: 0,
    slippyTileRequests: 0,
    unauthorizedRequests: 0,
    renderErrors: 0,
    cacheHits: 0,
    cacheMisses: 0
  },
  daily: {}
};

function request(handler, url) {
  return new Promise((resolve, reject) => {
    const response = {
      writeHead(status, headers) {
        this.status = status;
        this.headers = headers;
      },
      end(body = '') {
        resolve({ status: this.status, headers: this.headers, body: Buffer.from(body).toString('utf8') });
      }
    };
    Promise.resolve(handler({ method: 'GET', url, headers: { host: 'localhost' } }, response)).catch(reject);
  });
}

test('dashboard handler exposes only dashboard assets and supports the Serve mount path', async () => {
  const cacheDir = await mkdtemp(path.join(os.tmpdir(), 'pebble-dashboard-server-test-'));
  const handler = createDashboardHandler({
    cacheDir,
    metrics: { snapshot: async () => emptyMetrics }
  });

  const page = await request(handler, '/weather-radar-dashboard/');
  assert.equal(page.status, 200);
  assert.match(page.headers['Content-Security-Policy'], /frame-ancestors 'none'/);
  assert.match(page.body, /Tile server metrics/);

  const api = await request(handler, '/weather-radar-dashboard/api/dashboard');
  assert.equal(api.status, 200);
  const snapshot = JSON.parse(api.body);
  assert.equal(snapshot.metrics.totals.viewportRequests, 0);
  assert.equal(snapshot.locations.distinctLocations, 0);

  const world = await request(handler, '/api/world');
  assert.equal(world.status, 200);
  assert.equal(JSON.parse(world.body).type, 'Topology');

  assert.equal((await request(handler, '/maps/v2/wide/8/54/-1.png')).status, 404);
});
