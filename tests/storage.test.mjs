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
