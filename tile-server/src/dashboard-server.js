import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { DashboardData } from './dashboard-data.js';

const dashboardHtmlUrl = new URL('./dashboard.html', import.meta.url);
const worldTopologyUrl = new URL('../node_modules/world-atlas/countries-110m.json', import.meta.url);
const defaultBasePath = '/weather-radar-dashboard';

function securityHeaders(contentType) {
  return {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY'
  };
}

function send(response, status, body, contentType) {
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(body);
  response.writeHead(status, {
    ...securityHeaders(contentType),
    'Content-Length': payload.length
  });
  response.end(payload);
}

function normalizePath(pathname, basePath) {
  if (pathname === basePath) return '/';
  if (pathname.startsWith(`${basePath}/`)) return pathname.slice(basePath.length) || '/';
  return pathname;
}

export function createDashboardHandler({ metrics, cacheDir, basePath = defaultBasePath }) {
  const data = new DashboardData({ metrics, cacheDir });
  let html;
  let world;

  return async (request, response) => {
    try {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.writeHead(405, { Allow: 'GET, HEAD' });
        return response.end();
      }

      const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
      const pathname = normalizePath(url.pathname, basePath);
      if (pathname === '/healthz') {
        return send(response, 200, JSON.stringify({ status: 'ok' }), 'application/json; charset=utf-8');
      }
      if (pathname === '/api/dashboard') {
        const snapshot = await data.snapshot();
        return send(response, 200, JSON.stringify(snapshot), 'application/json; charset=utf-8');
      }
      if (pathname === '/api/world') {
        world ||= await readFile(worldTopologyUrl);
        return send(response, 200, world, 'application/json; charset=utf-8');
      }
      if (pathname === '/' || pathname === '/index.html') {
        html ||= await readFile(dashboardHtmlUrl);
        return send(response, 200, html, 'text/html; charset=utf-8');
      }
      return send(response, 404, JSON.stringify({ error: 'Not found' }), 'application/json; charset=utf-8');
    } catch (error) {
      console.error(error);
      return send(response, 500, JSON.stringify({ error: 'Dashboard unavailable' }), 'application/json; charset=utf-8');
    }
  };
}

export function createDashboardServer(options) {
  return createServer(createDashboardHandler(options));
}

export function startDashboardServer(options) {
  const port = Number(options.port);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) return null;
  const host = options.host || '127.0.0.1';
  const server = createDashboardServer(options);
  server.listen(port, host, () => {
    console.log(`Pebble metrics dashboard listening on http://${host}:${port}`);
  });
  return server;
}
