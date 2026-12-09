import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeLineup, contractEstimate, scorePlayers, taxEstimate, transactionStatus } from '../public/workspace/analysis.mjs';
import { validEntry } from '../src/validation.mjs';

test('CBT charges at thresholds, repeat years, and marginal tiers', () => {
  assert.equal(taxEstimate(2026, 244e6, 1).tax, 0);
  assert.equal(taxEstimate(2026, 264e6, 1).tax, 4e6);
  assert.equal(taxEstimate(2026, 284e6, 1).tax, 10.4e6);
  assert.equal(taxEstimate(2026, 304e6, 1).tax, 22.9e6);
  assert.equal(taxEstimate(2026, 314e6, 1).tax, 30.9e6);
  assert.equal(taxEstimate(2025, 301e6, 2).tax, 29.4e6);
  assert.equal(taxEstimate(2022, 250e6, 3).tax, 10e6);
  assert.equal(taxEstimate(2027, 400e6, 1), null);
  assert.equal(taxEstimate(2026, null, 1), null);
  assert.equal(taxEstimate(2026, 300e6, 0), null);
});

test('a contract handles zero, negative and positive WAR without dividing by zero', () => {
  const result = contractEstimate([{ war: 4, salary: 20e6 }, { war: 0, salary: 10e6 }, { war: -1, salary: 10e6 }], 8e6, .1);
  assert.equal(result.guarantee, 40e6);
  assert.equal(result.rows[0].costPerWar, 5e6);
  assert.equal(result.rows[1].costPerWar, null);
  assert.equal(result.rows[2].costPerWar, null);
  assert.equal(result.rows[2].market, -8e6);
  assert.ok(Math.abs(result.presentSurplus - (12e6 - 10e6 / 1.1 - 18e6 / 1.21)) < .01);
});

test('valuation pools exclude missing observations and reverse low-is-better metrics', () => {
  const p = (id, era, outs = 300) => ({ id, name: id, positions: ['P'], pitch: { era, ipouts: outs } });
  const pool = [p('a', 1), p('b', 2), p('c', 2), p('d', 4), p('e', null), p('f', .5, 129)];
  const result = scorePlayers(pool, { role: 'pitch', minimum: 300, position: 'P', weights: { era: 100 } });
  assert.deepEqual(result.map(({ player, score }) => [player.id, score]), [['a', 100], ['b', 50], ['c', 50], ['d', 0]]);
});

test('draft transactions fail closed and lineup checks do not imply roster legality', () => {
  assert.equal(transactionStatus({ kind: 'trade', from: 'NYA', to: 'NYA' }).status, 'Invalid');
  assert.equal(transactionStatus({ kind: 'trade', from: 'NYA', to: 'BOS' }).status, 'Unable to validate');
  assert.equal(transactionStatus({ kind: 'signing', from: '', to: 'NYA' }).status, 'Unable to validate');
  const players = [{ id: 'test123', name: 'Test player', clubs: { NYA: ['C'] }, bat: { ab: 4 } }];
  const result = analyzeLineup('NYA', players, [{ id: 'test123', position: 'C' }, { id: 'test123', position: 'C' }], 'missing');
  assert.equal(result.complete, false);
  assert.equal(result.issues.length, 3);
});

test('entry validation rejects unknown fields that affect formulas and duplicate watch records', () => {
  assert.equal(validEntry('watchlist', { kind: 'watchlist', revision: 0, payload: { players: ['judgeaa01', 'judgeaa01'] } }), false);
  assert.equal(validEntry('preferences', { kind: 'preferences', revision: 0, payload: { theme: 'light' } }), true);
  const id = '00000000-0000-0000-0000-000000000001';
  const entry = { kind: 'model', revision: 0, payload: { name: 'test', role: 'pitch', position: 'P', minimum: 300, weights: { era: 10 } } };
  assert.equal(validEntry(id, entry), true);
  entry.payload.weights.unknown = 10;
  assert.equal(validEntry(id, entry), false);
});
