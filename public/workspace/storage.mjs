import { validEntry } from './validation.mjs';

const key = 'frontofficeiq.workspace.v1';
const readError = 'Saved work could not be read in this browser. Check your storage settings.';
const writeError = 'Saved work could not be stored in this browser. Check your storage settings or available space.';

export function loadWorkspace() {
  let records;
  try {
    records = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(records)) throw new Error();
  } catch {
    throw new Error(readError);
  }
  return new Map(records.filter(entry => validEntry(entry?.id, entry) &&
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
