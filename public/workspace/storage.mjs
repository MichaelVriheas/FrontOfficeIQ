import { validEntry } from './validation.mjs';
import { BAT_METRICS, PITCH_METRICS } from './analysis.mjs';

const key = 'frontofficeiq.workspace.v1';
const readError = 'Saved work could not be read in this browser. Check your storage settings.';
const writeError = 'Saved work could not be stored in this browser. Check your storage settings or available space.';

const retired = new Set(["sc_xba","sc_xslg","sc_xwoba","sc_ev","sc_maxev","sc_la","sc_barrel","sc_hardhit","sc_sweet","sc_chase","sc_whiff","sc_zone","sc_zonecontact","sc_swing","sc_ground","sc_fly","sc_batspeed","sc_swinglength","sc_fast","sc_square","sc_sprint","sc_oaa","sc_arm","sc_xera","sc_velocity"]);
export function migrateRetiredStatcast(entry) {
  const p=entry?.payload;
  if(!p||!['bat','pitch'].includes(p.role)) return entry;
  if(entry.kind==='comparison'&&Array.isArray(p.columns)&&p.columns.some(k=>retired.has(k))) {
    const columns=p.columns.filter(k=>!retired.has(k));
    return {...entry,payload:{...p,columns:columns.length?columns:(p.role==='bat'?BAT_METRICS:PITCH_METRICS).slice(0,4).map(x=>x[0])}};
  }
  if(entry.kind==='model'&&p.weights&&typeof p.weights==='object'&&!Array.isArray(p.weights)&&Object.keys(p.weights).some(k=>retired.has(k))) {
    const weights=Object.fromEntries(Object.entries(p.weights).filter(([k])=>!retired.has(k)));
    if(!Object.values(weights).some(v=>Number.isFinite(v)&&v>0)) weights[p.role==='bat'?'ops':'era']=100;
    return {...entry,payload:{...p,weights}};
  }
  return entry;
}
export function loadWorkspace() {
  let records;
  try {
    records = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(records)) throw new Error();
  } catch {
    throw new Error(readError);
  }
  return new Map(records.map(migrateRetiredStatcast).filter(entry => validEntry(entry?.id, entry) &&
    entry.revision > 0 && typeof entry.updatedAt === 'string').map(entry => [entry.id, entry]));
}

function persist(entries) {
  try {
    localStorage.setItem(key, JSON.stringify([...entries.values()]));
  } catch {
    throw new Error(writeError);
  }
}

function checkRevision(entries, id, revision) {
  if ((entries.get(id)?.revision ?? 0) !== revision) {
    throw new Error('This saved entry changed in another tab. Reload and try again.');
  }
}

export function saveWorkspaceEntry(id, kind, payload, revision) {
  const entry = { id, kind, payload: structuredClone(payload), revision: revision + 1, updatedAt: new Date().toISOString() };
  if (!validEntry(id, entry)) throw new Error('Check the fields before saving this entry.');
  const entries = loadWorkspace();
  checkRevision(entries, id, revision);
  entries.delete(id);
  entries.set(id, entry);
  persist(entries);
  return { entry, entries };
}

export function deleteWorkspaceEntry(id, revision) {
  const entries = loadWorkspace();
  checkRevision(entries, id, revision);
  entries.delete(id);
  persist(entries);
  return entries;
}

export function clearWorkspace() {
  try {
    localStorage.removeItem(key);
  } catch {
    throw new Error(writeError);
  }
}

export function parseWorkspaceBackup(text, seasons) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error('This file does not contain valid JSON.');
  }
  if (backup?.version !== 1 || !Array.isArray(backup.entries)) throw new Error('Choose a FrontOfficeIQ version 1 export.');
  const entries = new Map();
  for (const raw of backup.entries) {
    const entry=migrateRetiredStatcast(raw);
    if (!validEntry(entry?.id, entry) || entry.revision < 1 || typeof entry.updatedAt !== 'string' ||
        !Number.isFinite(Date.parse(entry.updatedAt)) ||
        (entry.payload.season !== undefined && !seasons.includes(entry.payload.season))) {
      throw new Error('The backup contains an invalid or unsupported entry. Nothing was imported.');
    }
    if (entries.has(entry.id)) throw new Error('The backup contains duplicate entry IDs. Nothing was imported.');
    entries.set(entry.id, entry);
  }
  return entries;
}

export function restoreWorkspace(backup, replace = false) {
  const entries = replace ? new Map() : loadWorkspace();
  // Assign fresh revisions so stale tabs cannot overwrite restored versions.
  for (const [id, entry] of backup) {
    if (entries.has(id)) continue;
    const revision = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000000 + 1;
    entries.set(id, { ...entry, revision });
  }
  persist(entries);
  return entries;
}
