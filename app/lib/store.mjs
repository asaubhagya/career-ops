// jobs.json store: load, atomic write, serialized write lock, CRUD helpers.
import { readFile, writeFile, rename, mkdir } from 'fs/promises';
import { dirname } from 'path';
import { JOBS_FILE } from './paths.mjs';
import { normalizeStatus } from './states.mjs';

const STORE_VERSION = 1;

// Fields a client is allowed to set via POST/PATCH.
const EDITABLE = new Set([
  'company', 'role', 'url', 'location', 'priority', 'score', 'status',
  'archetype', 'nextStep', 'linkedinMessage', 'contacts', 'notes',
  'artifacts', 'interviewPrepPath',
]);
// Changes to these fields are recorded in history[].
const TRACKED = ['status', 'nextStep', 'notes'];

let chain = Promise.resolve(); // serializes writes (in-process lock)

export function slugify(...parts) {
  return parts
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export async function loadStore() {
  let doc;
  try {
    doc = JSON.parse(await readFile(JOBS_FILE, 'utf8'));
  } catch {
    return { version: STORE_VERSION, jobs: [] };
  }
  if (Array.isArray(doc)) return { version: STORE_VERSION, jobs: doc };
  if (!doc || !Array.isArray(doc.jobs)) return { version: STORE_VERSION, jobs: [] };
  return doc;
}

async function atomicWrite(doc) {
  await mkdir(dirname(JOBS_FILE), { recursive: true });
  const tmp = `${JOBS_FILE}.tmp`;
  await writeFile(tmp, JSON.stringify(doc, null, 2) + '\n', 'utf8');
  await rename(tmp, JOBS_FILE);
}

// Run a read-modify-write under the serialized lock. mutator(doc) may be async
// and should return a value to pass back to the caller.
function withWrite(mutator) {
  const run = chain.then(async () => {
    const doc = await loadStore();
    const result = await mutator(doc);
    await atomicWrite(doc);
    return result;
  });
  // keep the chain alive even if this op rejects
  chain = run.catch(() => {});
  return run;
}

export async function listJobs(status) {
  const { jobs } = await loadStore();
  if (!status) return jobs;
  const want = (await normalizeStatus(status)).toLowerCase();
  return jobs.filter((j) => String(j.status || '').toLowerCase() === want);
}

export async function getJob(id) {
  const { jobs } = await loadStore();
  return jobs.find((j) => j.id === id) || null;
}

function blankJob() {
  return {
    id: '', company: '', role: '', url: '', location: '', priority: '',
    score: null, status: 'Evaluated', archetype: '', dateAdded: '',
    nextStep: '', linkedinMessage: '', contacts: [],
    artifacts: { resumeMd: null, resumeHtml: null, resumePdf: null, resumeDocUrl: null, reportPath: null, coverPath: null },
    interviewPrepPath: null, followups: [], notes: '', history: [],
  };
}

function pickEditable(input) {
  const out = {};
  for (const k of Object.keys(input || {})) if (EDITABLE.has(k)) out[k] = input[k];
  return out;
}

export async function createJob(input) {
  const data = pickEditable(input);
  const job = { ...blankJob(), ...data };
  job.company = job.company || 'Unknown';
  job.role = job.role || 'Unknown role';
  job.id = slugify(job.company, job.role) || `job-${Date.now()}`;
  job.status = await normalizeStatus(job.status);
  job.dateAdded = new Date().toISOString().slice(0, 10);
  job.history = [{ at: new Date().toISOString(), field: 'created', from: null, to: job.status }];
  return withWrite(async (doc) => {
    if (doc.jobs.some((j) => j.id === job.id)) {
      const e = new Error('Job already exists');
      e.code = 'EXISTS';
      throw e;
    }
    doc.jobs.push(job);
    return job;
  });
}

export async function patchJob(id, input) {
  const data = pickEditable(input);
  if ('status' in data) data.status = await normalizeStatus(data.status);
  const appendFollowup = input && input.addFollowup ? input.addFollowup : null;

  return withWrite(async (doc) => {
    const job = doc.jobs.find((j) => j.id === id);
    if (!job) {
      const e = new Error('Not found');
      e.code = 'NOTFOUND';
      throw e;
    }
    const now = new Date().toISOString();
    for (const field of TRACKED) {
      if (field in data && data[field] !== job[field]) {
        job.history.push({ at: now, field, from: job[field] ?? null, to: data[field] ?? null });
      }
    }
    if (data.artifacts) data.artifacts = { ...job.artifacts, ...data.artifacts };
    Object.assign(job, data);
    if (appendFollowup && (appendFollowup.note || appendFollowup.channel)) {
      job.followups.push({
        date: appendFollowup.date || now.slice(0, 10),
        channel: appendFollowup.channel || 'note',
        note: appendFollowup.note || '',
      });
      job.history.push({ at: now, field: 'followup', from: null, to: appendFollowup.note || appendFollowup.channel });
    }
    return job;
  });
}
