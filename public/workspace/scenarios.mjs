import { analyzeLineup, contractEstimate, LINEUP_POSITIONS, TAX_THRESHOLDS, taxEstimate, transactionStatus } from './analysis.mjs';
import { button, h, heading, metrics, missing, option, stat, table, usd } from './ui.mjs';

const EMPTY_ROW = () => ({ id: '', position: '' });

export function newScenario(year, team) {
  return {
    name: team.name + ' ' + year,
    season: year,
    team: team.id,
    lineup: Array.from({ length: 9 }, EMPTY_ROW),
    pitcher: '',
    drafts: [],
    finance: { budget: null, base: null, taxPayroll: null, taxYear: Math.max(2022, Math.min(2026, year)),
      repeat: 1, dollarsPerWar: 0, discount: 0, contract: [{ salary: 0, war: 0 }] },
  };
}

const MOVE_TYPES = [
  ['trade', 'Trade'], ['signing', 'Free-agent signing'], ['extension', 'Extension'],
  ['release', 'Release'], ['assignment', 'Minor league assignment'], ['arbitration', 'Arbitration'],
];

function playerChoice(players, selected, prompt) {
  return option('', prompt, selected) + players.map(p => option(p.id, p.name, selected)).join('');
}

export function lineupReport(season, s) {
  const report = analyzeLineup(s.team, season.players, s.lineup, s.pitcher);
  if (report.issues.length) return '<div class="notice">' + report.issues.map(issue => '<p>' + h(issue) + '</p>').join('') + '</div>';
  return '<p class="muted">' + (report.complete ? 'All 9 batting slots, defensive positions and the starter are assigned.' :
    'Assign a player and position to each slot, plus a starting pitcher.') + '</p>';
}

function lineupView(season, s) {
  if (season.year < 2022) return '<p class="empty">The universal-DH lineup builder starts in 2022. You can research earlier seasons and save transaction or payroll drafts.</p>';
  const clubPlayers = season.players.filter(p => Object.hasOwn(p.clubs, s.team));
  const hitters = clubPlayers.filter(p => p.bat?.ab > 0 || p.bat?.pa > 0);
  const pitchers = clubPlayers.filter(p => p.clubs[s.team].includes('P'));
  const rows = s.lineup.map((slot, i) => [String(i + 1),
    '<select class="lineup" aria-label="Hitter ' + (i + 1) + '" data-lineup="' + i + '" data-field="id">' + playerChoice(hitters, slot.id, 'Pick hitter') + '</select>',
    '<select class="position" aria-label="Position ' + (i + 1) + '" data-lineup="' + i + '" data-field="position">' + option('', 'Position', slot.position) +
      LINEUP_POSITIONS.map(p => option(p, p, slot.position)).join('') + '</select>',
  ]);
  return '<p class="muted">Build from recorded club appearances. A season pool can include players who appeared on different dates.</p>' +
    '<div class="toolbar"><label>Starting pitcher<select id="starter">' + playerChoice(pitchers, s.pitcher, 'Pick starter') +
    '</select></label></div>' + table('Lineup order', ['Order', 'Hitter', 'Position'], rows) +
    '<div id="lineup-report" aria-live="polite">' + lineupReport(season, s) + '</div>';
}

export function scenarioHeading(title, caption, s, entry, extra = '') {
  return heading(title, caption, button('save-scenario', entry ? 'Save changes' : 'Save scenario', '', 'primary') +
    (entry ? button('copy-scenario', 'Duplicate') : '') + extra) +
    '<div class="toolbar"><label class="search-field">Scenario name<input id="scenario-name" maxlength="80" value="' + h(s.name) + '"></label></div>';
}

export function scenarioView(season, team, s, entry) {
  const drafts = s.drafts.map((d, i) => {
    const result = transactionStatus(d);
    const player = season.players.find(p => p.id === d.player)?.name;
    return [h(MOVE_TYPES.find(([key]) => key === d.kind)?.[1]), h(player || d.label || missing),
      h(d.from && d.to ? d.from + ' → ' + d.to : d.from || d.to || missing),
      '<span class="pill warning">' + h(result.status) + '</span>',
      [button('show-draft', 'Details', i) + button('remove-draft', 'Remove', i), 'actions']];
  });
  return scenarioHeading('Lineup and moves', team.name + ' · ' + s.season + ' · scenario draft', s, entry,
    '<button type="button" data-view="finance">Open payroll</button>') +
    '<div class="grid"><section class="panel"><h2>Lineup draft</h2>' + lineupView(season, s) + '</section>' +
    '<section class="panel"><h2>Transaction drafts</h2><p class="muted">Proposals remain unapplied while MLB eligibility is unverified.</p>' +
    '<div class="form-actions">' + button('draft-dialog', 'Draft a transaction', '', 'primary') + '</div>' +
    table('Transaction drafts', ['Type', 'Target', 'Club', 'Review', ''], drafts) + '</section></div>';
}

export function draftForm(season, team, initial = {}) {
  const selected = initial.player ?? '';
  const clubOptions = key => option('', 'Select club', key) + [...season.teams].sort((a, b) => a.name.localeCompare(b.name))
    .map(t => option(t.id, t.name, key)).join('');
  return '<form id="draft-form"><div class="form-fields">' +
    '<label>Transaction<select name="kind">' + MOVE_TYPES.map(([key, label]) => option(key, label, initial.kind)).join('') + '</select></label>' +
    '<label>Player<select name="player">' + playerChoice(season.players, selected, 'Choose player or enter target') + '</select></label>' +
    '<label>From club<select name="from">' + clubOptions(initial.from ?? team.id) + '</select></label>' +
    '<label>Receiving club<select name="to">' + clubOptions(initial.to ?? '') + '</select></label>' +
    '<label class="wide">Target label<input name="label" maxlength="80" value="' + h(initial.label) + '"></label>' +
    '<label class="wide">Terms and notes<textarea name="note" rows="4" maxlength="1500">' + h(initial.note) + '</textarea></label></div>' +
    '<div id="draft-status" aria-live="polite"></div><div class="form-actions"><button class="primary" type="submit">Add to scenario</button></div></form>';
}

const dollar = (name, label, value, max = 2000) => '<label>' + h(label) + '<input type="number" min="0" max="' + max +
  '" step=".000001" name="' + name + '" value="' + (value === null ? '' : value / 1e6) + '"></label>';

export function financeReport(f, team) {
  const room = f.budget === null || f.base === null ? null : f.budget - f.base;
  const tax = taxEstimate(f.taxYear, f.taxPayroll, f.repeat);
  const contract = contractEstimate(f.contract, f.dollarsPerWar, f.discount);
  const schedule = contract?.rows.map((row, i) => [String(i + 1), [usd(f.contract[i].salary), 'numeric'],
    [stat(f.contract[i].war, 'rate'), 'numeric'], [usd(row.market), 'numeric'],
    [usd(row.costPerWar), 'numeric'], [usd(row.presentSurplus), 'numeric']]) ?? [];
  return metrics([
    ['Reported salary subtotal', team.salary ? usd(team.salary.total) : 'Unavailable'],
    ['Cash budget room', usd(room)], ['Estimated CBT charge', tax ? usd(tax.tax) : missing],
    ['Present contract surplus', contract ? usd(contract.presentSurplus) : missing],
  ]) + '<section class="panel"><h2>Results</h2><p class="muted">' +
    (team.salary ? 'Lahman lists ' + h(team.salary.count) + ' player salary records for this team and season. The subtotal reflects those records.' :
      'Historical salary rows are available for 1985–2016. This team-season has no salary subtotal.') + '</p>' +
    (tax ? '<p>CBT threshold ' + h(usd(tax.threshold)) + ' · base charge ' + h(usd(tax.base)) +
      ' · surcharge ' + h(usd(tax.surcharge)) + '.</p>' : '<p class="muted">Enter your own separately calculated CBT payroll to estimate the tax.</p>') +
    '<p>Modeled guarantee ' + h(usd(contract?.guarantee)) + '.</p>' +
    table('Contract projection', ['Contract year', 'Cash salary', 'Assumed WAR', 'Market value', 'Cost/WAR', 'Present surplus'], schedule) + '</section>';
}

export function financeView(team, s, entry) {
  const f = s.finance;
  const contractRows = f.contract.map((row, i) => [
    String(i + 1), dollar('salary-' + i, 'Year ' + (i + 1) + ' salary ($M)', row.salary),
    '<label>Year ' + (i + 1) + ' projected WAR<input name="war-' + i + '" type="number" min="-30" max="30" step=".01" value="' + row.war + '"></label>',
  ]);
  return scenarioHeading('Payroll and contracts', team.name + ' · ' + s.season + ' · user assumptions', s, entry,
    '<button type="button" data-view="scenario">Open lineup and moves</button>') +
    '<form id="finance-form"><div class="grid"><section class="panel"><h2>Payroll assumptions</h2><div class="form-fields">' +
    dollar('base', 'Baseline cash payroll ($M)', f.base) + dollar('budget', 'Ownership budget ($M)', f.budget) +
    '</div><h2>Competitive Balance Tax</h2><div class="form-fields">' +
    dollar('taxPayroll', 'CBT payroll incl. adjustments ($M)', f.taxPayroll) +
    '<label>Tax season<select name="taxYear">' + Object.keys(TAX_THRESHOLDS).map(y => option(y, y, f.taxYear)).join('') +
    '</select></label><label>Consecutive year over<select name="repeat">' + option(1, 'First', f.repeat) +
    option(2, 'Second', f.repeat) + option(3, 'Third or later', f.repeat) + '</select></label></div></section>' +
    '<section class="panel"><h2>Contract assumptions</h2><div class="form-fields">' +
    dollar('dollarsPerWar', 'Market dollars per WAR ($M)', f.dollarsPerWar, 100) +
    '<label>Discount rate (%)<input name="discount" type="number" min="0" max="100" step=".01" value="' + (f.discount * 100) + '"></label></div>' +
    table('Contract inputs', ['Year', 'Annual cash', 'Projection'], contractRows) +
    '<div class="form-actions">' + button('add-contract-year', 'Add year') + button('remove-contract-year', 'Remove last year') + '</div></section></div>' +
    '<div class="form-actions"><button class="primary" type="submit">Recalculate</button></div></form>' +
    '<div id="finance-report" aria-live="polite">' + financeReport(f, team) + '</div>';
}

export function readFinance(form, current) {
  if (!form.reportValidity()) return null;
  const inputs = new FormData(form);
  const dollars = name => inputs.get(name) === '' ? null : Math.round(Number(inputs.get(name)) * 1e6);
  return {
    base: dollars('base'), budget: dollars('budget'), taxPayroll: dollars('taxPayroll'), taxYear: Number(inputs.get('taxYear')),
    repeat: Number(inputs.get('repeat')), dollarsPerWar: dollars('dollarsPerWar') ?? 0, discount: Number(inputs.get('discount')) / 100,
    contract: current.contract.map((_, i) => ({ salary: dollars('salary-' + i) ?? 0, war: Number(inputs.get('war-' + i)) })),
  };
}
