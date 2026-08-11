// Interview-prep: list per-company files + render story-bank or a chosen file.
import { readFile, readdir } from 'fs/promises';
import { INTERVIEW_PREP_DIR } from './paths.mjs';
import { resolveMarkdownIn } from './artifacts.mjs';
import { mdToHtml } from './md.mjs';

export async function listPrep() {
  try {
    const files = await readdir(INTERVIEW_PREP_DIR);
    return files.filter((f) => f.endsWith('.md')).sort();
  } catch {
    return [];
  }
}

export async function renderPrep(file) {
  const abs = resolveMarkdownIn(INTERVIEW_PREP_DIR, file);
  if (!abs) return null;
  try {
    const raw = await readFile(abs, 'utf8');
    return { file, html: mdToHtml(raw) };
  } catch {
    return null;
  }
}

// Default payload: list of files + rendered story-bank.md if present.
export async function prepIndex() {
  const files = await listPrep();
  let storyBank = null;
  if (files.includes('story-bank.md')) {
    storyBank = await renderPrep('story-bank.md');
  }
  return { files, storyBank };
}
