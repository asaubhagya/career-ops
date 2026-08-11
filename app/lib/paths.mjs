// Single source of truth for on-disk paths used by the app.
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// app/lib -> app -> repo root
export const REPO_ROOT = resolve(__dirname, '..', '..');
export const APP_DIR = resolve(REPO_ROOT, 'app');
export const PUBLIC_DIR = resolve(APP_DIR, 'public');
export const LOGS_DIR = resolve(APP_DIR, 'logs');

export const DATA_DIR = resolve(REPO_ROOT, 'data');
export const JOBS_FILE = resolve(DATA_DIR, 'jobs.json');

export const PROFILE_YML = resolve(REPO_ROOT, 'config', 'profile.yml');
export const CV_MD = resolve(REPO_ROOT, 'cv.md');
export const PROFILE_MD = resolve(REPO_ROOT, 'modes', '_profile.md');
export const STATES_YML = resolve(REPO_ROOT, 'templates', 'states.yml');

export const REPORTS_DIR = resolve(REPO_ROOT, 'reports');
export const INTERVIEW_PREP_DIR = resolve(REPO_ROOT, 'interview-prep');
export const TAILORED_DIR = resolve(REPO_ROOT, 'output', 'tailored');

// Directories an artifact/markdown request is allowed to read from.
export const ARTIFACT_ALLOWED = [TAILORED_DIR, REPORTS_DIR, INTERVIEW_PREP_DIR];
