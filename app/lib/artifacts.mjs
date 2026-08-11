// Safe resolution of artifact paths. Prevents path traversal: only files inside
// an allowlisted directory, with an allowed extension, may be served.
import { resolve, sep, extname } from 'path';
import { REPO_ROOT, ARTIFACT_ALLOWED } from './paths.mjs';

const ALLOWED_EXT = new Set(['.pdf', '.html', '.md']);

// requested is a repo-root-relative path (e.g. "output/tailored/foo.pdf").
// Returns the absolute path if safe, else null.
export function resolveArtifact(requested, { allowed = ARTIFACT_ALLOWED } = {}) {
  if (!requested || typeof requested !== 'string') return null;
  if (requested.includes('\0')) return null;
  // reject absolute inputs; resolve against repo root
  const abs = resolve(REPO_ROOT, requested);
  const ext = extname(abs).toLowerCase();
  if (!ALLOWED_EXT.has(ext)) return null;
  for (const base of allowed) {
    if (abs === base) continue;
    if (abs.startsWith(base + sep)) return abs;
  }
  return null;
}

// Restrict a markdown request to a single allowed directory (reports or prep).
export function resolveMarkdownIn(baseDir, file) {
  if (!file || typeof file !== 'string') return null;
  if (file.includes('\0') || file.includes('/') || file.includes('\\')) return null;
  if (extname(file).toLowerCase() !== '.md') return null;
  const abs = resolve(baseDir, file);
  if (abs !== baseDir && abs.startsWith(baseDir + sep)) return abs;
  return null;
}
