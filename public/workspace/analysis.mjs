export const BAT_METRICS = [
  ['pa', 'PA', 'count'], ['ab', 'AB', 'count'], ['h', 'H', 'count'], ['hr', 'HR', 'count'],
  ['rbi', 'RBI', 'count'], ['sb', 'SB', 'count'], ['avg', 'AVG', 'slash'], ['obp', 'OBP', 'slash'],
  ['slg', 'SLG', 'slash'], ['ops', 'OPS', 'slash'], ['iso', 'ISO', 'slash'], ['babip', 'BABIP', 'slash'],
  ['bb_rate', 'BB%', 'pct'], ['k_rate', 'K%', 'pct'],
];
export const PITCH_METRICS = [
  ['ipouts', 'IP', 'innings'], ['g', 'G', 'count'], ['gs', 'GS', 'count'], ['w', 'W', 'count'],
  ['l', 'L', 'count'], ['sv', 'SV', 'count'], ['so', 'SO', 'count'], ['bb', 'BB', 'count'],
  ['era', 'ERA', 'rate'], ['whip', 'WHIP', 'rate'], ['kbb_rate', 'K−BB%', 'pct'],
];
export const MODEL_METRICS = {
  bat: { ops: 'OPS', iso: 'ISO', bb_rate: 'BB%', k_rate: 'K%', hr: 'HR' },
  pitch: { era: 'ERA', whip: 'WHIP', kbb_rate: 'K−BB%', so: 'SO' },
};
const LOWER_IS_BETTER = new Set(['era', 'whip', 'k_rate']);
export const LINEUP_POSITIONS = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
export const TAX_THRESHOLDS = { 2022: 230e6, 2023: 233e6, 2024: 237e6, 2025: 241e6, 2026: 244e6 };

export function taxEstimate(year, taxPayroll, repeat) {
  const threshold = TAX_THRESHOLDS[year];
  if (!threshold || !Number.isSafeInteger(taxPayroll) || taxPayroll < 0 || ![1, 2, 3].includes(repeat)) return null;
  const over = Math.max(0, taxPayroll - threshold);
  const baseRate = [0.2, 0.3, 0.5][repeat - 1];
  const base = over * baseRate;
  const surcharge = Math.min(Math.max(over - 20e6, 0), 20e6) * 0.12 +
    Math.min(Math.max(over - 40e6, 0), 20e6) * (repeat === 1 ? 0.425 : 0.45) +
    Math.max(over - 60e6, 0) * 0.60;
  return { threshold, over, baseRate, base, surcharge, tax: Math.round(base + surcharge) };
}

export function contractEstimate(seasons, dollarsPerWar, discount) {
  if (!seasons.length || !Number.isFinite(dollarsPerWar) || dollarsPerWar < 0 ||
      !Number.isFinite(discount) || discount <= -1 ||
      seasons.some(row => !Number.isFinite(row.war) || !Number.isFinite(row.salary) || row.salary < 0)) return null;
  const rows = seasons.map(({ salary, war }, i) => {
    const market = war * dollarsPerWar;
    const surplus = market - salary;
    return { market, surplus, presentSurplus: surplus / (1 + discount) ** i, costPerWar: war > 0 ? salary / war : null };
  });
  return { rows, guarantee: seasons.reduce((sum, row) => sum + row.salary, 0),
    presentSurplus: rows.reduce((sum, row) => sum + row.presentSurplus, 0) };
}

export function scorePlayers(players, model) {
  const { role, minimum, weights, position } = model;
  const metrics = Object.entries(MODEL_METRICS[role] ?? {}).filter(([key]) => weights[key] > 0);
  if (!metrics.length) return [];
  const playingTime = role === 'bat' ? 'pa' : 'ipouts';
  const pool = players.filter(player =>
    (!position || player.positions.includes(position)) &&
    Number.isFinite(player[role]?.[playingTime]) && player[role][playingTime] >= minimum &&
    metrics.every(([key]) => Number.isFinite(player[role][key])));
  if (!pool.length) return [];
  const totalWeight = metrics.reduce((total, [key]) => total + weights[key], 0);
  const percentiles = new Map();
  for (const [key] of metrics) {
    const direction = LOWER_IS_BETTER.has(key) ? -1 : 1;
    const sorted = pool.map(player => [player[role][key], player.id]).sort((a, b) => direction * (a[0] - b[0]));
    const ranks = new Map();
    for (let i = 0; i < sorted.length;) {
      let end = i + 1;
      while (end < sorted.length && sorted[end][0] === sorted[i][0]) end += 1;
      const percentile = sorted.length === 1 ? 50 : 100 * (i + end - 1) / (2 * (sorted.length - 1));
      for (let j = i; j < end; j += 1) ranks.set(sorted[j][1], percentile);
      i = end;
    }
    percentiles.set(key, ranks);
  }
  return pool.map(player => ({ player, score: metrics.reduce(
    (total, [key]) => total + weights[key] * percentiles.get(key).get(player.id), 0) / totalWeight,
  })).sort((a, b) => b.score - a.score || a.player.name.localeCompare(b.player.name));
}

export function analyzeLineup(team, players, lineup, pitcher) {
  const results = [];
  const byId = new Map(players.filter(player => Object.hasOwn(player.clubs, team)).map(player => [player.id, player]));
  const usedPlayers = new Set();
  const usedPositions = new Set();
  for (const { id, position } of lineup) {
    if (!id && !position) continue;
    if (!id || !position) {
      results.push('Select a player and position for every populated batting slot.');
      continue;
    }
    const player = byId.get(id);
    if (!player) results.push('A selected hitter lacks a recorded appearance for this club and season.');
    else if (position !== 'DH' && !player.clubs[team].includes(position)) results.push(player.name + ' has no recorded club appearance at ' + position + '.');
    else if (position === 'DH' && !player.bat?.ab && !player.bat?.pa) results.push(player.name + ' has no recorded batting sample.');
    if (usedPlayers.has(id)) results.push('Each hitter can occupy one batting slot.');
    if (usedPositions.has(position)) results.push('Each lineup position can be assigned once.');
    usedPlayers.add(id);
    usedPositions.add(position);
  }
  if (pitcher && !byId.get(pitcher)?.clubs[team].includes('P')) results.push('Choose a pitcher with a recorded pitching appearance for this club.');
  if (pitcher && lineup.some(row => row.id === pitcher && row.position !== 'DH')) {
    results.push('A starting pitcher in this lineup can appear in the batting order at designated hitter.');
  }
  return { complete: results.length === 0 && usedPositions.size === 9 && Boolean(pitcher), issues: [...new Set(results)] };
}

export function transactionStatus(draft) {
  if (draft.kind === 'trade' && draft.from === draft.to) {
    return { status: 'Invalid', reason: 'Choose two different clubs for a trade.' };
  }
  const required = {
    trade: 'Assignment rights, consent and no-trade terms, transaction date, player status, and both clubs’ official roster records',
    signing: 'Free-agent eligibility, contract terms, applicable minimum salary, and the club’s official roster records',
    release: 'Contract, waiver and consent requirements, and the club’s official roster records',
    assignment: 'Option history, consent and waiver requirements, recall dates, and the club’s official roster records',
    extension: 'Existing contract, player consent, effective dates, and applicable filing requirements',
    arbitration: 'Confirmed service time, arbitration eligibility and filing information',
  }[draft.kind] ?? 'Applicable contractual, eligibility and roster records';
  return { status: 'Unable to validate', reason: required + ' require verification before this proposal can be applied.' };
}
