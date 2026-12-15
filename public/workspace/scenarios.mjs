import { payrollPanel } from './financial-reference.mjs';
import { analyzeLineup, contractEstimate, LINEUP_POSITIONS, TAX_THRESHOLDS, taxEstimate, transactionStatus } from './analysis.mjs';
import { clubAbbr, clubAbbrList, barChart, compactMoney, clubMark, button, h, heading, metrics, missing, option, stat, table, usd } from './ui.mjs';
import { TRADE_SIDE_LIMIT } from './validation.mjs';

const EMPTY_ROW = () => ({ id: '', position: '' });

export function newScenario(year, team) {
  return {
    name: team.name + ' ' + year,
    season: year,
    team: team.id,
    lineup: Array.from({ length: 9 }, EMPTY_ROW),
    pitcher: '',
    drafts: [],
    finance: { budget: null, base: null, taxPayroll: null, taxYear: Object.hasOwn(TAX_THRESHOLDS, year) ? year : null,
      repeat: null, dollarsPerWar: null, discount: null, contract: [{ salary: null, war: null }] },
  };
}

const MOVE_TYPES = [
  ['trade', 'Trade'], ['signing', 'Free-agent signing'], ['extension', 'Extension'],
  ['release', 'Release'], ['assignment', 'Minor league assignment'], ['arbitration', 'Arbitration'],
];

function playerChoice(players, selected, prompt) {
  return option('', prompt, selected) + players.map(p => option(p.id, p.name, selected)).join('');
}

function lineupDiamond(season,s){
 const positions=[['CF',50,15],['LF',20,27],['RF',80,27],['SS',36,44],['2B',64,44],['3B',18,61],['1B',82,61],['P',50,65],['C',50,88],['DH',85,88]];
 const names=new Map(season.players.map(p=>[p.id,p.name]));
 return '<div class="field-board" role="group" aria-label="Draft defensive positions"><svg viewBox="0 0 500 300" preserveAspectRatio="none" aria-hidden="true"><path d="M250 267 88 170Q250 -48 412 170Z" fill="none" stroke="var(--edge)" stroke-width="2"/><path d="M250 267 90 182 250 75 410 182Z" fill="none" stroke="var(--accent)" stroke-opacity=".45" stroke-width="2"/></svg>'+positions.map(([pos,x,y])=>{const ids=pos==='P'?[s.pitcher]:s.lineup.filter(r=>r.position===pos).map(r=>r.id);const label=ids.filter(Boolean).map(id=>names.get(id)??id).join(' / ')||'Unassigned';return '<span class="field-slot" style="left:'+x+'%;top:'+y+'%" title="'+h(pos+': '+label)+'"><strong>'+pos+'</strong><span>'+h(label)+'</span></span>';}).join('')+'</div>';
}
export function lineupReport(season, s) {
  const report = analyzeLineup(s.team, season.players, s.lineup, s.pitcher);
  if (report.issues.length) return lineupDiamond(season,s)+'<div class="notice">' + report.issues.map(issue => '<p>' + h(issue) + '</p>').join('') + '</div>';
  return lineupDiamond(season,s)+'<p class="muted">' + (report.complete ? 'All 9 batting slots, defensive positions and the starter are assigned.' :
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
    const count = (d.tradeOut?.length ?? 0) + (d.tradeIn?.length ?? 0);
    return [h(MOVE_TYPES.find(([key]) => key === d.kind)?.[1]), h(d.label || player || (count ? count + ' players' : missing)),
      h(d.from && d.to ? clubAbbr(d.from) + ' → ' + clubAbbr(d.to) : clubAbbr(d.from || d.to || missing)),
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
    '<div id="trade-participants" class="wide"></div>' +
    '<label class="wide">Terms and notes<textarea name="note" rows="4" maxlength="1500">' + h(initial.note) + '</textarea></label></div>' +
    '<div id="draft-status" aria-live="polite"></div><div class="form-actions"><button class="primary" type="submit">Add to scenario</button></div></form>';
}

export function tradeParticipants(season, draft) {
  if (draft.kind !== 'trade') return '';
  const side = (club, key, label) => {
    const selected = draft[key] ?? [];
    const choices = season.players.filter(p => Object.hasOwn(p.clubs, club)).sort((a, b) => a.name.localeCompare(b.name));
    const options = choices.map(p => option(p.id, p.name, selected.includes(p.id) ? p.id : '')).join('');
    return '<label>' + label + '<select name="' + key + '" multiple size="6"' + (options ? '' : ' disabled') + '>' + options + '</select></label>';
  };
  return '<fieldset><legend>Trade package</legend><p class="muted">Select up to ' + TRADE_SIDE_LIMIT +
    ' players on each side. Choices come from recorded season appearances. Include players outside that pool in the notes.</p>' +
    '<div class="trade-sides"><section class="trade-side"><h3>'+clubMark(draft.from||'—')+' '+h(season.teams.find(t=>t.id===draft.from)?.name??'Outgoing club')+'</h3>'+side(draft.from,'tradeOut','Outgoing players')+'</section><section class="trade-side"><h3>'+clubMark(draft.to||'—')+' '+h(season.teams.find(t=>t.id===draft.to)?.name??'Incoming club')+'</h3>'+side(draft.to,'tradeIn','Incoming players')+'</section></div></fieldset>';
}

const dollar = (name, label, value, max = 2000) => '<label>' + h(label) + '<input type="number" min="0" max="' + max +
  '" step=".000001" name="' + name + '" value="' + (value === null ? '' : value / 1e6) + '"></label>';

export function financeReport(f, team, year, players = []) {
  const room = f.budget === null || f.base === null ? null : f.budget - f.base;
  const supportsTax = Object.hasOwn(TAX_THRESHOLDS, year);
  const tax = supportsTax ? taxEstimate(f.taxYear, f.taxPayroll, f.repeat) : null;
  const contract = contractEstimate(f.contract, f.dollarsPerWar, f.discount);
  const guarantee = f.contract.length && f.contract.every(row => Number.isFinite(row.salary))
    ? f.contract.reduce((sum, row) => sum + row.salary, 0) : null;
  const schedule = f.contract.map((row, i) => [String(i + 1), [usd(row.salary), 'numeric'],
    [stat(row.war, 'rate'), 'numeric'], [usd(contract?.rows[i].market), 'numeric'],
    [usd(Number.isFinite(row.salary) && row.war > 0 ? row.salary / row.war : null), 'numeric'],
    [usd(contract?.rows[i].presentSurplus), 'numeric']]);
  const rows = players.filter(player => Number.isFinite(player.salary[team.id]))
    .sort((a, b) => b.salary[team.id] - a.salary[team.id])
    .map(player => [button('profile', player.name, player.id, 'text'), [usd(player.salary[team.id]), 'numeric']]);
  return payrollPanel(team,year) + metrics([
    ['Reported salary subtotal', team.salary ? usd(team.salary.total) : 'Unavailable'],
    ['Cash budget room', usd(room)], ['Estimated CBT charge', tax ? usd(tax.tax) : missing],
    ['Present contract surplus', contract ? usd(contract.presentSurplus) : missing],
  ]) + '<section class="panel"><h2>Results</h2><p class="muted">' +
    (team.salary ? 'Lahman lists ' + h(team.salary.count) + ' player salary records for this club and year. This is the reported subtotal.' :
      'The historical salary source covers 1985–2016. This club-season has no reported subtotal.') + '</p>' +
    (tax ? '<p>CBT threshold ' + h(usd(tax.threshold)) + ' · base charge ' + h(usd(tax.base)) +
      ' · surcharge ' + h(usd(tax.surcharge)) + '.</p>' :
      '<p class="muted">' + (supportsTax ? 'Enter adjusted CBT payroll and consecutive payor year to estimate the tax.' :
        'CBT rules for this scenario year are outside the calculator’s 2022–2026 coverage.') + '</p>') +
    (tax?.draftPenalty ? '<p class="notice">The draft-pick penalty applies above the second surcharge threshold. The highest available Rule 4 pick moves back ten places. When that pick is in the top six, the next-highest available pick moves back instead.</p>' : '') +
    '<p>Modeled guaranteed cash ' + h(usd(guarantee)) + ' · Modeled cash AAV ' +
    h(usd(guarantee === null ? null : guarantee / f.contract.length)) + '.</p>' +
    (contract ? '' : '<p class="muted">Enter salary and WAR for every year, dollars per WAR, and a discount rate to calculate present surplus.</p>') +
    (tax?barChart('CBT payroll versus threshold',[{label:'Adjusted payroll',value:f.taxPayroll},{label:'Threshold',value:tax.threshold}],compactMoney,'User assumptions · not official payroll.'): '')+barChart('Modeled annual cash',f.contract.map((r,i)=>({label:'Year '+(i+1),value:r.salary})),compactMoney,'User assumptions; missing years omitted.') + (contract?barChart('Discounted annual surplus',contract.rows.map((r,i)=>({label:'Year '+(i+1),value:r.presentSurplus})),compactMoney,'User assumptions; negative values in red.'): '')+table('Contract projection', ['Contract year', 'Cash salary', 'Assumed WAR', 'Market value', 'Cost/WAR', 'Present surplus'], schedule) + '</section>' +
    (rows.length ? '<section class="panel"><h2>Reported player salaries</h2>' + table('Reported player salaries', ['Player', 'Salary'], rows) + '</section>' : '');
}

export function financeView(team, s, entry, players) {
  const f = s.finance;
  const contractRows = f.contract.map((row, i) => [
    String(i + 1), dollar('salary-' + i, 'Year ' + (i + 1) + ' salary ($M)', row.salary),
    '<label>Year ' + (i + 1) + ' projected WAR<input name="war-' + i + '" type="number" min="-30" max="30" step=".01" value="' + h(row.war) + '"></label>',
  ]);
  return scenarioHeading('Payroll and contracts', team.name + ' · ' + s.season + ' · user assumptions', s, entry,
    '<button type="button" data-view="scenario">Open lineup and moves</button>') +
    '<form id="finance-form"><div class="grid"><section class="panel"><h2>Payroll assumptions</h2><div class="form-fields">' +
    dollar('base', 'Baseline cash payroll ($M)', f.base) + dollar('budget', 'Ownership budget ($M)', f.budget) +
    '</div><h2>Competitive Balance Tax</h2>' +
    (Object.hasOwn(TAX_THRESHOLDS, s.season) ? '<div class="form-fields">' +
      dollar('taxPayroll', 'CBT payroll incl. adjustments ($M)', f.taxPayroll) +
      '<label>Tax season<select name="taxYear">' + Object.keys(TAX_THRESHOLDS).map(y => option(y, y, f.taxYear ?? s.season)).join('') +
      '</select></label><label>Consecutive year over<select name="repeat">' + option('', 'Select payor year', f.repeat ?? '') +
      option(1, 'First', f.repeat) + option(2, 'Second', f.repeat) + option(3, 'Third or later', f.repeat) +
      '</select></label></div>' : '<p class="muted">This scenario year is outside the 2022–2026 calculator.</p>') + '</section>' +
    '<section class="panel"><h2>Contract assumptions</h2><div class="form-fields">' +
    dollar('dollarsPerWar', 'Market dollars per WAR ($M)', f.dollarsPerWar, 100) +
    '<label>Discount rate (%)<input name="discount" type="number" min="0" max="100" step=".01" value="' + (f.discount === null ? '' : Number((f.discount * 100).toFixed(2))) + '"></label></div>' +
    table('Contract inputs', ['Year', 'Annual cash', 'Projection'], contractRows) +
    '<div class="form-actions">' + button('add-contract-year', 'Add year') + button('remove-contract-year', 'Remove last year') + '</div></section></div>' +
    '<div class="form-actions"><button class="primary" type="submit">Recalculate</button></div></form>' +
    '<div id="finance-report" aria-live="polite">' + financeReport(f, team, s.season, players) + '</div>';
}

export function readFinance(form, current) {
  if (!form.reportValidity()) return null;
  const inputs = new FormData(form);
  const number = name => {
    const value = inputs.get(name);
    return value === null || value === '' ? null : Number(value);
  };
  const scale = (name, multiplier) => {
    const value = number(name);
    return value === null ? null : value * multiplier;
  };
  const dollars = name => {
    const value = scale(name, 1e6);
    return value === null ? null : Math.round(value);
  };
  return {
    base: dollars('base'), budget: dollars('budget'),
    taxPayroll: inputs.has('taxPayroll') ? dollars('taxPayroll') : current.taxPayroll,
    taxYear: inputs.has('taxYear') ? number('taxYear') : current.taxYear,
    repeat: inputs.has('repeat') ? number('repeat') : current.repeat,
    dollarsPerWar: dollars('dollarsPerWar'), discount: scale('discount', .01),
    contract: current.contract.map((_, i) => ({ salary: dollars('salary-' + i), war: number('war-' + i) })),
  };
}

export function compareScenarios(entries, teamName) {
  const rows = [
    ['Club', s => teamName(s.team, s.season)],
    ['Season', s => s.season],
    ['Lineup slots assigned', s => s.lineup.filter(row => row.id && row.position).length],
    ['Starter selected', s => s.pitcher ? 'Yes' : 'No'],
    ['Unapplied transaction drafts', s => s.drafts.length],
    ['Cash payroll input', s => usd(s.finance.base)],
    ['Budget input', s => usd(s.finance.budget)],
    ['Cash budget room', s => usd(s.finance.budget === null || s.finance.base === null ? null : s.finance.budget - s.finance.base)],
    ['Adjusted CBT payroll input', s => usd(s.finance.taxPayroll)],
    ['Tax year', s => Object.hasOwn(TAX_THRESHOLDS, s.season) ? s.finance.taxYear ?? missing : missing],
    ['Estimated CBT charge', s => {
      const f = s.finance;
      return usd(Object.hasOwn(TAX_THRESHOLDS, s.season) ? taxEstimate(f.taxYear, f.taxPayroll, f.repeat)?.tax : null);
    }],
    ['Modeled contract surplus', s => {
      const f = s.finance;
      return usd(contractEstimate(f.contract, f.dollarsPerWar, f.discount)?.presentSurplus);
    }],
  ];
  return '<p class="muted">Each column uses that scenario’s own year and assumptions.</p>' +
    table('Scenario comparison', ['Metric', ...entries.map(e => e.payload.name)],
      rows.map(([label, read]) => [label, ...entries.map(e => h(read(e.payload)))]));
}
