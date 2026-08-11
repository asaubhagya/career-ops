#!/usr/bin/env node
// career-ops job-search app — zero-dependency HTTP server.
// Serves a mobile-first SPA + JSON API over a fixed port. Reachable across a
// Tailscale tailnet when bound to 0.0.0.0.

import { createServer } from 'http';
import { networkInterfaces } from 'os';
import { resolve, sep } from 'path';
import 'dotenv/config';

import { PUBLIC_DIR } from './lib/paths.mjs';
import { json, error, sendFile, readJsonBody } from './lib/respond.mjs';
import { getStates } from './lib/states.mjs';
import { listJobs, getJob, createJob, patchJob } from './lib/store.mjs';
import { getProfile } from './lib/profile.mjs';
import { renderReport } from './lib/reports.mjs';
import { prepIndex, renderPrep } from './lib/prep.mjs';
import { resolveArtifact } from './lib/artifacts.mjs';

const PORT = Number(process.env.APP_PORT || 4321);
const HOST = process.env.APP_HOST || '0.0.0.0';

async function handleApi(req, res, url) {
  const { pathname, searchParams } = url;
  const method = req.method;

  // /api/jobs
  if (pathname === '/api/jobs' && method === 'GET') {
    return json(res, { jobs: await listJobs(searchParams.get('status')) });
  }
  if (pathname === '/api/jobs' && method === 'POST') {
    try {
      const body = await readJsonBody(req);
      return json(res, await createJob(body), 201);
    } catch (e) {
      return error(res, e.code === 'EXISTS' ? 409 : 400, e.message);
    }
  }

  // /api/jobs/:id
  const jobMatch = pathname.match(/^\/api\/jobs\/([^/]+)$/);
  if (jobMatch) {
    const id = decodeURIComponent(jobMatch[1]);
    if (method === 'GET') {
      const job = await getJob(id);
      return job ? json(res, job) : error(res, 404, 'Not found');
    }
    if (method === 'PATCH') {
      try {
        const body = await readJsonBody(req);
        return json(res, await patchJob(id, body));
      } catch (e) {
        return error(res, e.code === 'NOTFOUND' ? 404 : 400, e.message);
      }
    }
  }

  if (pathname === '/api/states' && method === 'GET') {
    return json(res, { states: await getStates() });
  }

  if (pathname === '/api/profile' && method === 'GET') {
    return json(res, await getProfile());
  }

  // /api/reports/:file  OR  /api/reports
  if (pathname === '/api/reports' && method === 'GET') {
    const { listReports } = await import('./lib/reports.mjs');
    return json(res, { reports: await listReports() });
  }
  const reportMatch = pathname.match(/^\/api\/reports\/(.+)$/);
  if (reportMatch && method === 'GET') {
    const rendered = await renderReport(decodeURIComponent(reportMatch[1]));
    return rendered ? json(res, rendered) : error(res, 404, 'Report not found');
  }

  // /api/interview-prep  (?file= renders one)
  if (pathname === '/api/interview-prep' && method === 'GET') {
    const file = searchParams.get('file');
    if (file) {
      const r = await renderPrep(file);
      return r ? json(res, r) : error(res, 404, 'Prep file not found');
    }
    return json(res, await prepIndex());
  }

  // /api/artifact?path=
  if (pathname === '/api/artifact' && method === 'GET') {
    const abs = resolveArtifact(searchParams.get('path'));
    if (!abs) return error(res, 403, 'Forbidden path');
    return sendFile(res, abs, { inline: true });
  }

  return error(res, 404, 'Unknown endpoint');
}

async function handleStatic(req, res, url) {
  if (req.method !== 'GET') return error(res, 405, 'Method not allowed');
  // map URL path to a file under PUBLIC_DIR; default + fallback to index.html
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const abs = resolve(PUBLIC_DIR, '.' + rel);
  if (abs !== PUBLIC_DIR && !abs.startsWith(PUBLIC_DIR + sep)) {
    return error(res, 403, 'Forbidden');
  }
  // SPA fallback: unknown non-asset path -> index.html
  if (!/\.[a-z0-9]+$/i.test(rel)) {
    return sendFile(res, resolve(PUBLIC_DIR, 'index.html'));
  }
  return sendFile(res, abs);
}

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const work = url.pathname.startsWith('/api/')
    ? handleApi(req, res, url)
    : handleStatic(req, res, url);
  Promise.resolve(work).catch((e) => {
    if (!res.headersSent) error(res, 500, e?.message || 'Server error');
  });
});

function lanAddresses() {
  const out = [];
  const nics = networkInterfaces();
  for (const name of Object.keys(nics)) {
    for (const ni of nics[name] || []) {
      if (ni.family === 'IPv4' && !ni.internal && !ni.address.startsWith('169.254.')) {
        out.push({ name, address: ni.address });
      }
    }
  }
  return out;
}

server.listen(PORT, HOST, () => {
  console.log(`\n  career-ops app running`);
  console.log(`  ├─ local:    http://localhost:${PORT}`);
  for (const { name, address } of lanAddresses()) {
    console.log(`  ├─ ${name.padEnd(9)} http://${address}:${PORT}`);
  }
  console.log(`  └─ tailnet:  http://<mac-mini-tailscale-name>:${PORT}  (open this on your phone)\n`);
});
