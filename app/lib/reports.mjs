// Read an evaluation report .md, split off the `## Machine Summary` YAML fence
// (parsed via js-yaml), and render the rest of the body to HTML.
import { readFile, readdir } from 'fs/promises';
import yaml from 'js-yaml';
import { REPORTS_DIR } from './paths.mjs';
import { resolveMarkdownIn } from './artifacts.mjs';
import { mdToHtml } from './md.mjs';

export async function listReports() {
  try {
    const files = await readdir(REPORTS_DIR);
    return files.filter((f) => f.endsWith('.md') && !f.endsWith('-RESERVED.md')).sort();
  } catch {
    return [];
  }
}

export async function renderReport(file) {
  const abs = resolveMarkdownIn(REPORTS_DIR, file);
  if (!abs) return null;
  let raw;
  try {
    raw = await readFile(abs, 'utf8');
  } catch {
    return null;
  }

  // Find a "## Machine Summary" heading; everything after it (optionally inside a
  // ```yaml fence) is parsed as YAML; everything before is rendered as the body.
  let summary = null;
  let body = raw;
  const m = raw.match(/\n#{1,6}\s+Machine Summary\s*\n/i);
  if (m) {
    body = raw.slice(0, m.index);
    let tail = raw.slice(m.index + m[0].length);
    const fence = tail.match(/```(?:ya?ml)?\s*\n([\s\S]*?)\n```/i);
    const yamlText = fence ? fence[1] : tail;
    try {
      summary = yaml.load(yamlText) || null;
    } catch {
      summary = null;
    }
  }

  return { file, summary, html: mdToHtml(body) };
}
