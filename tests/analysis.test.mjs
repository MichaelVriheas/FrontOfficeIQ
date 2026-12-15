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

test('multi-player trade drafts preserve legacy drafts and fail closed with complete packages', async () => {
  const { newScenario } = await import('../public/workspace/scenarios.mjs');
  const legacy = { kind: 'trade', player: 'judgeaa01', from: 'NYA', to: 'BOS', label: '', note: '' };
  const proposal = { ...legacy, player: '', tradeOut: ['judgeaa01', 'ruthba01'], tradeIn: ['yastrca01'] };
  const payload = newScenario(2026, { id: 'NYA', name: 'Yankees' });
  payload.drafts = [legacy, proposal];
  const valid = () => validEntry(crypto.randomUUID(), { kind: 'scenario', revision: 1, payload });
  assert.equal(valid(), true);
  assert.equal(transactionStatus(proposal).status, 'Unable to validate');
  assert.equal(transactionStatus({ ...proposal, tradeIn: ['judgeaa01'] }).status, 'Invalid');
  payload.drafts[1] = { ...proposal, tradeOut: ['judgeaa01', 'judgeaa01'] };
  assert.equal(valid(), false);
  payload.drafts[1] = { ...proposal, kind: 'release' };
  assert.equal(valid(), false);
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

test('blank inputs stay unknown and historical scenario dates never calculate a modern tax', async () => {
  const { newScenario, financeReport } = await import('../public/workspace/scenarios.mjs');
  const team = { id: 'NYA', name: 'Yankees', salary: null };
  const old = newScenario(1927, team);
  assert.equal(old.finance.taxYear, null);
  assert.deepEqual(old.finance.contract, [{ salary: null, war: null }]);
  assert.equal(validEntry(crypto.randomUUID(), { kind: 'scenario', revision: 1, payload: old }), true);
  const legacy = { ...old.finance, taxYear: 2022, taxPayroll: 300e6, repeat: 1 };
  const historicalReport = financeReport(legacy, team, old.season);
  assert.match(historicalReport, /outside the calculator/);
  assert.doesNotMatch(historicalReport, /CBT threshold|Modeled guaranteed cash \$0/);
  assert.equal(contractEstimate([{ salary: null, war: 0 }], 9e6, 0), null);
  assert.equal(contractEstimate([{ salary: 0, war: 0 }], 9e6, null), null);
  assert.equal(contractEstimate([{ salary: 0, war: 0 }], 9e6, 0).guarantee, 0);
  assert.equal(taxEstimate(2026, 284e6, 1).draftPenalty, false);
  assert.equal(taxEstimate(2026, 284e6 + 1, 1).draftPenalty, true);
});

test('club filters rank the selected stint and a two-way player is visible in both roles', async () => {
  const { selectPlayers, defaults, playerProfile } = await import('../public/workspace/research.mjs');
  const player = { id: 'otest001', name: 'Test Two Way', birthYear: 1994, clubs: { NYA: ['DH', 'P'], BOS: ['DH'] },
    positions: ['DH', 'P'], salary: {}, bat: { pa: 400, hr: 45 }, pitch: { ipouts: 200, era: 2.2 },
    splits: { NYA: { bat: { pa: 40, hr: 5 }, pitch: { ipouts: 200, era: 2.2 } },
      BOS: { bat: { pa: 360, hr: 40 }, pitch: null } } };
  const s = { year: 2026, players: [player] };
  assert.equal(selectPlayers(s, { ...defaults(), team: 'NYA', minimum: 50 }).length, 0);
  assert.equal(selectPlayers(s, { ...defaults(), team: 'BOS', minimum: 50 }).length, 1);
  assert.equal(selectPlayers(s, { ...defaults(), team: 'BOS', role: 'pitch' }).length, 0);
  assert.equal(selectPlayers(s, { ...defaults(), team: 'NYA', role: 'pitch' }).length, 1);
  const profile = playerProfile({ ...player, seasons: [{ ...player, year: 2026 }] }, 2026, false);
  assert.match(profile, /2026 club splits/);
  assert.match(profile, /<dt>OPS<\/dt>/);
  assert.match(profile, /<dt>FIP<\/dt>/);
});

test('career rates use pooled denominators and skip seasons without the selected role', async () => {
  const { summarizePeriod } = await import('../public/workspace/analysis.mjs');
  const career = { seasons: [
    { year: 2024, clubs: { NYA: [] }, bat: { h: 4, ab: 10, '2b': 0, '3b': 0, hr: 0, bb: 0, sf: 0, hbp: 0, pa: 10 }, pitch: null },
    { year: 2025, clubs: { BOS: [] }, bat: { h: 18, ab: 90, '2b': 0, '3b': 0, hr: 0, bb: 0, sf: 0, hbp: 0, pa: 90 }, pitch: null },
    { year: 2026, clubs: { BOS: [] }, bat: null, pitch: { ipouts: 30, er: 3, bb: 0, h: 5, fip: 2.8 } },
  ] };
  const bat = summarizePeriod(career, 'bat', 2024, 2026);
  assert.equal(bat.stats.avg, .22);
  assert.equal(bat.stats.ops, .44);
  assert.deepEqual(bat.years, [2024, 2025]);
  assert.deepEqual(bat.clubs, ['NYA', 'BOS']);
  assert.equal(summarizePeriod(career, 'pitch', 2024, 2026).stats.era, 2.7);
  assert.equal(summarizePeriod(career, 'pitch', 2024, 2025).stats.era, null);
});
