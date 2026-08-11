// Assemble GET /api/profile from profile.yml + cv.md + modes/_profile.md.
import { readFile } from 'fs/promises';
import yaml from 'js-yaml';
import { PROFILE_YML, CV_MD, PROFILE_MD } from './paths.mjs';
import { mdToHtml } from './md.mjs';

async function readSafe(path) {
  try {
    return await readFile(path, 'utf8');
  } catch {
    return '';
  }
}

export async function getProfile() {
  const [ymlRaw, cvRaw, posRaw] = await Promise.all([
    readSafe(PROFILE_YML),
    readSafe(CV_MD),
    readSafe(PROFILE_MD),
  ]);

  let parsed = {};
  try {
    parsed = ymlRaw ? yaml.load(ymlRaw) || {} : {};
  } catch {
    parsed = {};
  }

  return {
    candidate: parsed.candidate || {},
    target_roles: parsed.target_roles || {},
    narrative: parsed.narrative || {},
    compensation: parsed.compensation || {},
    location: parsed.location || {},
    cvHtml: cvRaw ? mdToHtml(cvRaw) : '<p>No cv.md found.</p>',
    positioningHtml: posRaw ? mdToHtml(posRaw) : '',
  };
}
