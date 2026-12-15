import {SC_METRICS,SC_MODEL,scDirection} from './savant.mjs';
export const BAT_METRICS = [
  ['pa', 'PA', 'count'], ['ab', 'AB', 'count'], ['h', 'H', 'count'], ['hr', 'HR', 'count'],
  ['g', 'G', 'count'], ['r', 'R', 'count'], ['2b', '2B', 'count'], ['3b', '3B', 'count'],
  ['bb', 'BB', 'count'], ['so', 'SO', 'count'], ['rbi', 'RBI', 'count'], ['sb', 'SB', 'count'], ['avg', 'AVG', 'slash'], ['obp', 'OBP', 'slash'],
  ['slg', 'SLG', 'slash'], ['ops', 'OPS', 'slash'], ['iso', 'ISO', 'slash'], ['babip', 'BABIP', 'slash'],
  ['bb_rate', 'BB%', 'pct'], ['k_rate', 'K%', 'pct'],
  ['jb_war','JB WAR (est.)','rate'], ['jb_war162','JB WAR/162','rate'],
  ['1b','1B','count'], ['tb','TB','count'], ['ibb','IBB','count'], ['hbp','HBP','count'], ['sf','SF','count'], ['sh','SH','count'], ['gidp','GIDP','count'], ['cs','CS','count'], ['sb_rate','SB%','pct'], ['bb_k','BB/K','rate'], ['hr_rate','HR/PA','pct'], ['rc_basic','RC (basic)','rate'], ['woba','wOBA','slash'], ['wraa','wRAA','rate'], ['wrc','wRC','rate'], ['ops_index','OPS index (no park adj.)','index'], ['wrc_index','wRC index (no park adj.)','index'],
];
BAT_METRICS.push(...SC_METRICS.bat);
export const PITCH_METRICS = [
  ['ipouts', 'IP', 'innings'], ['g', 'G', 'count'], ['gs', 'GS', 'count'], ['w', 'W', 'count'],
  ['l', 'L', 'count'], ['sv', 'SV', 'count'], ['so', 'SO', 'count'], ['bb', 'BB', 'count'],
  ['era', 'ERA', 'rate'], ['fip', 'FIP', 'rate'], ['whip', 'WHIP', 'rate'], ['kbb_rate', 'K−BB%', 'pct'],
  ['jb_war','JB WAR (est.)','rate'], ['jb_war162','JB WAR/162','rate'],
  ['h','H','count'], ['r','R','count'], ['er','ER','count'], ['hr','HR','count'], ['hbp','HBP','count'], ['ibb','IBB','count'], ['bfp','BF','count'], ['wp','WP','count'], ['bk','BK','count'], ['k9','K/9','rate'], ['bb9','BB/9','rate'], ['hr9','HR/9','rate'], ['h9','H/9','rate'], ['k_bb','K/BB','rate'], ['k_rate','K%','pct'], ['bb_rate','BB%','pct'], ['era_index','ERA index (no park adj.)','index'], ['fip_index','FIP index (no park adj.)','index'],
];
PITCH_METRICS.push(...SC_METRICS.pitch);
export const MODEL_METRICS = {
  bat: { ops: 'OPS', iso: 'ISO', bb_rate: 'BB%', k_rate: 'K%', hr: 'HR', jb_war:'JB WAR (est.)', woba:'wOBA', wraa:'wRAA', wrc:'wRC', ops_index:'OPS index', wrc_index:'wRC index', sb_rate:'SB%', bb_k:'BB/K', hr_rate:'HR/PA' },
  pitch: { era: 'ERA', fip: 'FIP', whip: 'WHIP', kbb_rate: 'K−BB%', so: 'SO', jb_war:'JB WAR (est.)', k9:'K/9', bb9:'BB/9', hr9:'HR/9', h9:'H/9', k_bb:'K/BB', k_rate:'K%', bb_rate:'BB%', era_index:'ERA index', fip_index:'FIP index' },
};
Object.assign(MODEL_METRICS.bat,SC_MODEL.bat);Object.assign(MODEL_METRICS.pitch,SC_MODEL.pitch);
const lowerIsBetter = (role,key) => key.startsWith('sc_')?scDirection(role,key)<0:role==='bat' ? key==='k_rate' : ['era','fip','whip','bb_rate','bb9','hr9','h9','era_index','fip_index'].includes(key);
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
  return { threshold, over, baseRate, base, surcharge, tax: Math.round(base + surcharge), draftPenalty: over > 40e6 };
}

export function contractEstimate(seasons, dollarsPerWar, discount) {
  if (!seasons.length || !Number.isFinite(dollarsPerWar) || dollarsPerWar < 0 ||
      !Number.isFinite(discount) || discount < 0 || discount > 1 ||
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
    const direction = lowerIsBetter(role,key) ? -1 : 1;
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
  if (draft.kind === 'trade' && draft.from && draft.from === draft.to) {
    return { status: 'Invalid', reason: 'Choose two different clubs for a trade.' };
  }
  if (draft.kind === 'trade' && draft.tradeOut?.some(id => draft.tradeIn?.includes(id))) {
    return { status: 'Invalid', reason: 'A player cannot be included on both sides of a trade.' };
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

export function summarizePeriod(career, role, from, to) {
  const seasons = career.seasons.filter(s => s.year >= from && s.year <= to && s[role] &&
    (role !== 'bat' || s.bat.ab > 0 || s.bat.pa > 0 || s.bat.bb > 0));
  const samples = seasons.map(s => s[role]);
  const sum = key => samples.length && samples.every(sample => Number.isFinite(sample[key]))
    ? samples.reduce((total, sample) => total + sample[key], 0) : null;
  const ratio = (numerator, denominator) => numerator !== null && denominator > 0 ? numerator / denominator : null;
  const value = (...keys) => keys.every(key => sum(key) !== null);
  const metrics = role === 'bat' ? BAT_METRICS : PITCH_METRICS;
  const stats = Object.fromEntries(metrics.filter(([, , type]) => type === 'count' || type === 'innings').map(([key]) => [key, sum(key)]));
  if (role === 'bat') {
    const bases = value('h', '2b', '3b', 'hr') ? sum('h') + sum('2b') + 2 * sum('3b') + 3 * sum('hr') : null;
    stats.avg = ratio(sum('h'), sum('ab'));
    stats.slg = ratio(bases, sum('ab'));
    stats.obp = value('h', 'ab', 'bb', 'hbp', 'sf')
      ? ratio(sum('h') + sum('bb') + sum('hbp'), sum('ab') + sum('bb') + sum('hbp') + sum('sf')) : null;
    stats.ops = stats.obp !== null && stats.slg !== null ? stats.obp + stats.slg : null;
    stats.iso = bases !== null ? ratio(bases - sum('h'), sum('ab')) : null;
    stats.babip = value('h', 'hr', 'ab', 'so', 'sf')
      ? ratio(sum('h') - sum('hr'), sum('ab') - sum('so') - sum('hr') + sum('sf')) : null;
    stats.bb_rate = ratio(sum('bb'), sum('pa'));
    stats.k_rate = ratio(sum('so'), sum('pa'));
    stats['1b']=value('h','2b','3b','hr')?sum('h')-sum('2b')-sum('3b')-sum('hr'):null;
    stats.tb=bases;
    stats.sb_rate=value('sb','cs')?ratio(sum('sb'),sum('sb')+sum('cs')):null;
    stats.bb_k=ratio(sum('bb'),sum('so'));
    stats.hr_rate=ratio(sum('hr'),sum('pa'));
    stats.rc_basic=value('h','bb','ab')&&bases!==null?ratio((sum('h')+sum('bb'))*bases,sum('ab')+sum('bb')):null;
    stats.woba=ratio(sum('woba_num'),sum('woba_den'));
    stats.wraa=sum('wraa');stats.wrc=sum('wrc');
  } else {
    stats.era = value('er') ? ratio(27 * sum('er'), sum('ipouts')) : null;
    stats.whip = value('bb', 'h') ? ratio(3 * (sum('bb') + sum('h')), sum('ipouts')) : null;
    stats.kbb_rate = value('so', 'bb') ? ratio(sum('so') - sum('bb'), sum('bfp')) : null;
    for(const [raw,k] of [['so','k9'],['bb','bb9'],['hr','hr9'],['h','h9']]) stats[k]=value(raw)?ratio(27*sum(raw),sum('ipouts')):null;
    stats.k_bb=ratio(sum('so'),sum('bb'));stats.k_rate=ratio(sum('so'),sum('bfp'));stats.bb_rate=ratio(sum('bb'),sum('bfp'));
    const eligible = samples.filter(sample => sample.ipouts !== 0);
    stats.fip = eligible.every(sample => Number.isFinite(sample.fip) && Number.isFinite(sample.ipouts))
      ? ratio(eligible.reduce((total, sample) => total + sample.fip * sample.ipouts, 0), sum('ipouts')) : null;
  }
  stats.jb_war=sum('jb_war'); // additive, but only across complete recorded seasons
  return { stats, years: seasons.map(s => s.year), clubs: [...new Set(seasons.flatMap(s => Object.keys(s.clubs)))] };
}
