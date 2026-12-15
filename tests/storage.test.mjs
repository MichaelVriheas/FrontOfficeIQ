import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clearWorkspace, deleteWorkspaceEntry, loadWorkspace, saveWorkspaceEntry } from '../public/workspace/storage.mjs';

test('browser saves restore independent entries and reject stale revisions', () => {
  const memory = new Map();
  globalThis.localStorage = {
    getItem: key => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
    removeItem: key => memory.delete(key),
  };
  const players = ['judgeaa01'];
  saveWorkspaceEntry('watchlist', 'watchlist', { players }, 0);
  players.push('ruthba01');
  saveWorkspaceEntry('preferences', 'preferences', { theme: 'light' }, 0);
  assert.deepEqual(loadWorkspace().get('watchlist').payload.players, ['judgeaa01']);
  assert.equal(loadWorkspace().get('preferences').payload.theme, 'light');
  assert.throws(() => saveWorkspaceEntry('watchlist', 'watchlist', { players }, 0), /changed in another tab/);
  const updated = saveWorkspaceEntry('watchlist', 'watchlist', { players }, 1);
  assert.equal(updated.entry.revision, 2);
  assert.throws(() => deleteWorkspaceEntry('watchlist', 1), /changed in another tab/);
  assert.equal(deleteWorkspaceEntry('watchlist', 2).has('preferences'), true);
  clearWorkspace();
  assert.equal(loadWorkspace().size, 0);
});

test('version 1 backups validate atomically, skip conflicts, and restore on explicit replacement', async () => {
  const { parseWorkspaceBackup, restoreWorkspace } = await import('../public/workspace/storage.mjs');
  clearWorkspace();
  saveWorkspaceEntry('preferences', 'preferences', { theme: 'light' }, 0);
  const entry = { id: 'preferences', kind: 'preferences', payload: { theme: 'dark' }, revision: 3, updatedAt: '2026-12-14T00:00:00.000Z' };
  const parse = entries => parseWorkspaceBackup(JSON.stringify({ version: 1, entries }), [2026]);
  assert.throws(() => parse([entry, entry]), /duplicate entry IDs/);
  assert.throws(() => parse([{ ...entry, payload: { theme: 'invalid' } }]), /invalid or unsupported/);
  assert.equal(loadWorkspace().get('preferences').payload.theme, 'light');
  const backup = parse([entry]);
  assert.equal(restoreWorkspace(backup).get('preferences').payload.theme, 'light');
  assert.equal(restoreWorkspace(backup, true).get('preferences').payload.theme, 'dark');
  assert.equal(loadWorkspace().get('preferences').payload.theme, 'dark');
});

test('named watchlists and active selection restore alongside the original list', async () => {
  const { parseWorkspaceBackup, restoreWorkspace } = await import('../public/workspace/storage.mjs');
  clearWorkspace();
  const id = crypto.randomUUID();
  saveWorkspaceEntry('watchlist', 'watchlist', { players: ['judgeaa01'] }, 0);
  saveWorkspaceEntry(id, 'watchlist', { name: 'Target hitters', players: ['ruthba01'] }, 0);
  saveWorkspaceEntry('preferences', 'preferences', { theme: 'light', watchlist: id }, 0);
  const text = JSON.stringify({ version: 1, entries: [...loadWorkspace().values()] });
  const backup = parseWorkspaceBackup(text, [2026]);
  const restored = restoreWorkspace(backup, true);
  assert.deepEqual(restored.get('watchlist').payload.players, ['judgeaa01']);
  assert.deepEqual(restored.get(id).payload, { name: 'Target hitters', players: ['ruthba01'] });
  assert.equal(restored.get('preferences').payload.watchlist, id);
  assert.throws(() => saveWorkspaceEntry(id, 'watchlist', { name: '', players: [] }, restored.get(id).revision), /Check the fields/);
});
