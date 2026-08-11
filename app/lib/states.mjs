// Canonical statuses from templates/states.yml + alias normalization + pill colors.
import { readFile } from 'fs/promises';
import yaml from 'js-yaml';
import { STATES_YML } from './paths.mjs';

// Color per dashboard_group, for the UI status pills.
const COLORS = {
  evaluated: '#6b7280', // gray
  applied: '#2563eb',   // blue
  responded: '#0891b2', // cyan
  interview: '#7c3aed', // violet
  offer: '#16a34a',     // green
  rejected: '#dc2626',  // red
  discarded: '#9ca3af', // light gray
  skip: '#a16207',      // amber/brown
};

let cache = null;

async function load() {
  if (cache) return cache;
  const doc = yaml.load(await readFile(STATES_YML, 'utf8'));
  const states = (doc?.states || []).map((s) => ({
    id: s.id,
    label: s.label,
    aliases: s.aliases || [],
    group: s.dashboard_group || s.id,
    description: s.description || '',
    color: COLORS[s.dashboard_group || s.id] || '#6b7280',
  }));
  // alias/label/id -> canonical label
  const lookup = new Map();
  for (const s of states) {
    lookup.set(s.label.toLowerCase(), s.label);
    lookup.set(s.id.toLowerCase(), s.label);
    for (const a of s.aliases) lookup.set(String(a).toLowerCase(), s.label);
  }
  cache = { states, lookup };
  return cache;
}

export async function getStates() {
  return (await load()).states;
}

// Map any input (alias, id, label, with stray markdown/whitespace) to a canonical
// label. Falls back to 'Evaluated' when unrecognized.
export async function normalizeStatus(input) {
  const { lookup } = await load();
  if (!input) return 'Evaluated';
  const cleaned = String(input).replace(/\*/g, '').trim().toLowerCase();
  return lookup.get(cleaned) || 'Evaluated';
}
