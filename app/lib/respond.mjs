// Small HTTP response + request helpers (no framework).
import { createReadStream } from 'fs';
import { stat } from 'fs/promises';
import { extname } from 'path';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

export function mimeFor(path) {
  return MIME[extname(path).toLowerCase()] || 'application/octet-stream';
}

export function json(res, body, status = 200) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

export function error(res, status, message) {
  json(res, { error: message }, status);
}

export async function sendFile(res, path, { inline = true, contentType } = {}) {
  try {
    const info = await stat(path);
    if (!info.isFile()) return error(res, 404, 'Not found');
    res.writeHead(200, {
      'Content-Type': contentType || mimeFor(path),
      'Content-Length': info.size,
      'Content-Disposition': inline ? 'inline' : 'attachment',
      'Cache-Control': 'no-store',
    });
    createReadStream(path).pipe(res);
  } catch {
    error(res, 404, 'Not found');
  }
}

// Read a JSON request body with a size cap. Returns {} for empty bodies.
export function readJsonBody(req, { limit = 256 * 1024 } = {}) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}
