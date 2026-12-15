import {savantPanel} from './savant.mjs';
import { payrollText, payrollNote, payrollPanel, playerSalaryPanel } from './financial-reference.mjs';
import { BAT_METRICS, LINEUP_POSITIONS, MODEL_METRICS, PITCH_METRICS, scorePlayers } from './analysis.mjs';
import { button, csvCell, download, fold, h, heading, metrics, missing, n, option, playerButton, stat, table, usd } from './ui.mjs';

const PAGE = 30;
const PLAYER_COLUMNS = {
  bat: ['pa', 'hr', 'avg', 'obp', 'slg', 'ops', 'woba', 'ops_index'],
  pitch: ['ipouts', 'gs', 'so', 'era', 'fip', 'whip', 'kbb_rate', 'era_index'],
};
export const getMetrics = role => role === 'bat' ? BAT_METRICS : PITCH_METRICS;
export const defaults = () => ({
  query: '', team: '', position: '', role: 'bat', minimum: 0, minAge: null, maxAge: null,
  sort: 'pa', desc: true, page: 1, columns: { bat: [...PLAYER_COLUMNS.bat], pitch: [...PLAYER_COLUMNS.pitch] },
});
export const defaultModel = role => ({
  name: role === 'bat' ? 'Hitter model' : 'Pitcher model', role, position: '', minimum: 300,
  weights: role === 'bat' ? { ops: 60, iso: 20, bb_rate: 20, k_rate: 0, hr: 0 } : { era: 40, whip: 30, kbb_rate: 30, so: 0 },
});

function roleOptions(selected) {
  return option('bat', 'Hitters', selected) + option('pitch', 'Pitchers', selected);
}

function positionOptions(selected) {
  return option('', 'All positions', selected) + [...LINEUP_POSITIONS, 'P'].map(pos => option(pos, pos, selected)).join('');
}

function clubSample(player, role, club) {
  if (!club) return player[role];
  if (!Object.hasOwn(player.clubs, club)) return null;
  const s=player.splits ? player.splits[club]?.[role] : player[role];
  return s?Object.fromEntries(Object.entries(s).filter(([k])=>!k.startsWith('sc_'))):s;
}

export function sourceCredit(season) {
  const source = season.source;
  return source?.notice
    ? [source.notice, source.url, 'Source release ' + source.release, 'Games through ' + source.through]
    : ['Source: SABR Lahman Database 2025, copyright 1996–2025 SABR via Sean Lahman. Adapted by FrontOfficeIQ. CC BY-SA 3.0.',
      'https://sabr.org/lahman-database/', 'https://creativecommons.org/licenses/by-sa/3.0/'];
}

export function databaseView(season, filters) {
  const fields = getMetrics(filters.role);
  return heading('Player database', season.year + ' regular season · Select a club for its stint totals. All clubs shows combined season totals. Statcast columns use imported observations (local overrides published); available only in all-club view.',
    button('export-players', 'Export filtered CSV')) +
    '<section class="panel"><form id="player-filters" class="toolbar"><label class="search-field">Find a player<input type="search" name="query" value="' + h(filters.query) + '"></label>' +
    '<label>Club<select name="team">' + option('', 'All clubs', filters.team) + [...season.teams].sort((a, b) => a.name.localeCompare(b.name))
      .map(t => option(t.id, t.name, filters.team)).join('') + '</select></label>' +
    '<label>Role<select name="role">' + roleOptions(filters.role) + '</select></label>' +
    '<label>Position<select name="position">' + positionOptions(filters.position) + '</select></label>' +
    '<label>Minimum ' + (filters.role === 'bat' ? 'PA' : 'IP') + '<input name="minimum" type="number" min="0" max="4000" step="1" value="' + filters.minimum + '"></label>' +
    '<label>Min. age<input name="minAge" type="number" min="0" max="100" value="' + h(filters.minAge) + '"></label>' +
    '<label>Max. age<input name="maxAge" type="number" min="0" max="100" value="' + h(filters.maxAge) + '"></label></form>' +
    '<details><summary>Visible columns</summary><div class="pills">' + fields.map(([key, label]) =>
      '<label><span><input type="checkbox" data-db-column="' + key + '"' + (filters.columns[filters.role].includes(key) ? ' checked' : '') + '> ' + h(label) + '</span></label>'
    ).join('') + '</div></details><div id="database-results"></div></section>';
}

export function selectPlayers(season, filters) {
  const playingTimeKey = filters.role === 'bat' ? 'pa' : 'ipouts';
  const minimum = filters.minimum * (filters.role === 'bat' ? 1 : 3);
  const q = fold(filters.query);
  const rows = season.players.filter(p => {
    const sample = clubSample(p, filters.role, filters.team);
    const age = p.birthYear === null ? null : season.year - p.birthYear;
    return sample && (filters.role !== 'bat' || sample.ab > 0 || sample.pa > 0) &&
      (!q || fold(p.name).includes(q) || p.id.includes(q)) && (!filters.team || Object.hasOwn(p.clubs, filters.team)) &&
      (!filters.position || (filters.team ? p.clubs[filters.team] : p.positions).includes(filters.position)) && (!minimum || sample[playingTimeKey] >= minimum) &&
      (filters.minAge === null || (age !== null && age >= filters.minAge)) &&
      (filters.maxAge === null || (age !== null && age <= filters.maxAge));
  });
  const dir = filters.desc ? -1 : 1;
  const key = filters.sort;
  rows.sort((a, b) => {
    if (key === 'name') return dir * a.name.localeCompare(b.name);
    const x = clubSample(a, filters.role, filters.team)[key];
    const y = clubSample(b, filters.role, filters.team)[key];
    if (Number.isFinite(x) && Number.isFinite(y)) return dir * (x - y) || a.name.localeCompare(b.name);
    return Number.isFinite(x) ? -1 : Number.isFinite(y) ? 1 : a.name.localeCompare(b.name);
  });
  return rows;
}

function sortColumn(key, label, filters) {
  const current = filters.sort === key;
  const aria = current ? ' aria-sort="' + (filters.desc ? 'descending' : 'ascending') + '"' : '';
  return { th: '<th scope="col"' + aria + '>' + button('sort-players', label + (current ? (filters.desc ? ' ↓' : ' ↑') : ''), key) + '</th>' };
}

export function databaseResults(season, filters, compare, watchlist) {
  const rows = selectPlayers(season, filters);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  filters.page = Math.min(filters.page, pages);
  const start = (filters.page - 1) * PAGE;
  const visible = getMetrics(filters.role).filter(([key]) => filters.columns[filters.role].includes(key));
  const headers = [sortColumn('name', 'Player', filters), 'Clubs', 'Pos.', 'Age', ...visible.map(([key, label]) => sortColumn(key, label, filters)), 'Actions'];
  const cells = rows.slice(start, start + PAGE).map(p => [
    playerButton(p), h(filters.team || Object.keys(p.clubs).join(' / ')), h((filters.team ? p.clubs[filters.team] : p.positions).slice(0, 3).join(' / ') || missing),
    [n(p.birthYear === null ? null : season.year - p.birthYear), 'numeric'],
    ...visible.map(([key, , type]) => [stat(clubSample(p, filters.role, filters.team)[key], type), 'numeric']),
    [button('toggle-compare', compare.includes(p.id) ? 'Selected' : 'Compare', p.id) +
      button('watch-player', watchlist.includes(p.id) ? 'Unwatch' : 'Watch', p.id), 'actions'],
  ]);
  return table('Player results', headers, cells) +
    '<div class="pager"><span>' + n(rows.length) + ' results · Page ' + filters.page + ' of ' + pages + '</span><div class="actions">' +
    '<button type="button" data-action="page-players" data-value="-1"' + (filters.page === 1 ? ' disabled' : '') + '>Previous</button>' +
    '<button type="button" data-action="page-players" data-value="1"' + (filters.page >= pages ? ' disabled' : '') + '>Next</button></div></div>';
}

export function exportPlayers(season, filters) {
  const visible = getMetrics(filters.role).filter(([key]) => filters.columns[filters.role].includes(key));
  const headers = ['FrontOfficeIQ player ID', 'Player', 'Teams', 'Season', 'Position', 'Age (year minus birth year)',
    ...visible.map(([key, label]) => key === 'ipouts' ? 'IP (innings.outs)' : label)];
  const rows = selectPlayers(season, filters).map(p => [p.id, p.name, (filters.team || Object.keys(p.clubs).join('/')), season.year,
    (filters.team ? p.clubs[filters.team] : p.positions).join('/'), p.birthYear === null ? '' : season.year - p.birthYear,
    ...visible.map(([key, , type]) => type === 'innings' && Number.isFinite(clubSample(p, filters.role, filters.team)[key]) ?
      stat(clubSample(p, filters.role, filters.team)[key], type) : clubSample(p, filters.role, filters.team)[key])]);
  const credit = sourceCredit(season);
  if(visible.some(([key])=>key.startsWith('sc_')))credit.push('Statcast columns: Baseball Savant leaderboard imports, local values take precedence; user-supplied and not independently verified. Combined season only.', 'https://baseballsavant.mlb.com/');
  download('frontofficeiq-' + season.year + '-' + filters.role + '.csv', [headers, ...rows, [], credit].map(row => row.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
}

export function comparisonView(season, ids, role, columns) {
  const players = ids.map(id => season.players.find(p => p.id === id)).filter(Boolean);
  const fields = getMetrics(role);
  const rows = fields.filter(([key]) => columns[role].includes(key)).map(([key, label, type]) =>
    [h(label), ...players.map(p => [stat(p[role]?.[key], type), 'numeric'])]);
  const titles = players.map(p => p.name);
  const roster = [
    ['Club stints', ...players.map(p => h(Object.keys(p.clubs).join(' / ')))],
    ['Positions', ...players.map(p => h(p.positions.join(' / ') || missing))],
    ['Age in season year', ...players.map(p => n(p.birthYear === null ? null : season.year - p.birthYear))],
    ['Historical salary records', ...players.map(p => h(Object.entries(p.salary).map(([team, value]) => team + ' ' + usd(value)).join(' · ') || missing))],
  ];
  const chips = players.map(p => '<span class="pill">' + playerButton(p) + button('toggle-compare', 'Remove ' + p.name, p.id) + '</span>').join(' ');
  const chooser = '<div class="toolbar"><label class="search-field">Find a player for comparison<input id="compare-search" type="search" placeholder="Type a name"></label>' +
    '<label>Metric group<select id="comparison-role">' + roleOptions(role) + '</select></label></div>' +
    '<div id="compare-hits" aria-live="polite"></div>';
  return heading('Player comparison', season.year + ' regular season · Select up to four players for a side-by-side comparison. Statcast uses imported observations; local values take precedence.',
    button('period-comparison', 'Compare careers or periods') +
    (players.length >= 2 ? button('save-comparison', 'Save comparison', '', 'primary') : '')) +
    '<section class="panel">' + chooser + '<div class="pills">' + chips + '</div>' +
    (players.length >= 2 ? '<details><summary>Metrics</summary><div class="pills">' + fields.map(([key, label]) =>
      '<label><span><input type="checkbox" data-compare-column="' + key + '"' + (columns[role].includes(key) ? ' checked' : '') + '> ' + h(label) + '</span></label>'
    ).join('') + '</div></details>' + table('Player comparison', ['Metric', ...titles], [...roster, ...rows]) :
    '<p class="empty">Select at least two players to compare them.</p>') + '</section>';
}

export function comparisonHits(season, input, picked) {
  const q = fold(input);
  if (!q) return '';
  const results = season.players.filter(p => !picked.includes(p.id) && fold(p.name).includes(q)).slice(0, 8);
  return results.length ? '<ul class="rows">' + results.map(p => '<li><span>' + playerButton(p) + ' <small>' +
    h(Object.keys(p.clubs).join(' / ')) + '</small></span>' + button('toggle-compare', 'Add to comparison', p.id) + '</li>').join('') + '</ul>' :
    '<p class="empty">No matching players in this season.</p>';
}


function profileAnalytics(career,active,isBat){
 const groups=[['bat','Batting analytics',BAT_METRICS.filter(f=>!f[0].startsWith('sc_'))],['pitch','Pitching analytics',PITCH_METRICS.filter(f=>!f[0].startsWith('sc_'))]];
 const blocks=groups.filter(([role])=>role==='bat'?isBat:!!active.pitch).map(([role,title,fields])=>{
   const sample=active[role]??{};
   const headline=(role==='bat'?['jb_war','avg','obp','slg','ops','woba','wraa','wrc','ops_index','wrc_index','iso','babip','bb_rate','k_rate','sb_rate']:['jb_war','era','fip','whip','k9','bb9','hr9','k_rate','bb_rate','kbb_rate','k_bb','era_index','fip_index']);
   const highlights=fields.filter(([key])=>headline.includes(key)).map(([key,label,unit])=>[label,stat(sample[key],unit)]);
   const available=fields.filter(([key])=>Number.isFinite(sample[key])).length;
   const seasonRows=fields.map(([key,label,unit])=>[h(label),[stat(sample[key],unit),'numeric']]);
   const careerFields=fields.filter(([key])=>(role==='bat'?['jb_war','pa','hr','sb','avg','obp','slg','ops','woba','wraa','wrc','ops_index','wrc_index','iso','bb_rate','k_rate']:['jb_war','ipouts','so','era','fip','whip','k9','bb9','hr9','kbb_rate','era_index','fip_index']).includes(key));
   const seasons=[...career.seasons].reverse().filter(s=>role==='bat'?(s.bat?.pa>0||s.bat?.ab>0):!!s.pitch);
   return '<section class="panel"><h3>'+h(title)+' · '+h(active.year)+'</h3><p class="muted">'+available+' of '+fields.length+' metrics available for this season. Indexes compare with all covered major leagues in that season; no park adjustment. For batting indexes, higher is better; pitching run indexes, lower is better.</p>'+metrics(highlights)+
    '<details open><summary>Complete '+h(role==='bat'?'batting':'pitching')+' statistics</summary>'+table(title,['Metric','Value'],seasonRows)+'</details>'+
    '<details><summary>Advanced statistics by season</summary>'+table(title+' by season',['Year','Club',...careerFields.map(x=>x[1])],seasons.map(s=>[h(s.year),h(Object.keys(s.clubs).join(' / ')),...careerFields.map(([key,,unit])=>[stat(s[role]?.[key],unit),'numeric'])]))+'</details></section>';
 }).join('');
 const tracking='https://baseballsavant.mlb.com/';
 const fg='https://www.fangraphs.com/players';
 return blocks+'<section class="panel"><h3>Additional advanced metrics</h3><p class="muted">Standalone fWAR and bWAR, 2026 WAR, park-adjusted OPS+, ERA+, wRC+, xFIP and DRS are not yet available as validated data in this release. Statcast is supported separately via imported leaderboards. No estimates are substituted for these metrics. Historical JB WAR is Neil Paine’s blended estimate through 2025 when the optional dataset matches; it is distinct from fWAR and bWAR. <a href="https://github.com/Neil-Paine-1/MLB-WAR-data-historical">Method and source</a>.</p><p><a href="'+tracking+'" target="_blank" rel="noopener noreferrer">Baseball Savant</a> · <a href="'+fg+'" target="_blank" rel="noopener noreferrer">FanGraphs</a> · <a href="https://www.baseball-reference.com/search/search.fcgi?search='+encodeURIComponent(career.name)+'" target="_blank" rel="noopener noreferrer">Baseball Reference player search</a></p></section>';
}

export function playerProfile(career, year, watched) {
  const active = career.seasons.find(s => s.year === year) ?? career.seasons.at(-1);
  const isBat = active.bat?.ab > 0 || active.bat?.pa > 0;
  const profileMetrics = [
    ...(isBat ? [['PA', n(active.bat.pa)], ['HR', n(active.bat.hr)], ['OPS', stat(active.bat.ops, 'slash')]] : []),
    ...(active.pitch ? [['IP', stat(active.pitch.ipouts, 'innings')], ['ERA', stat(active.pitch.era, 'rate')],
      ['FIP', stat(active.pitch.fip, 'rate')]] : []),
  ];
  const splits = Object.entries(active.splits ?? {}).map(([team, { bat, pitch }]) =>
    [h(team), n(bat?.pa), n(bat?.hr), stat(bat?.ops, 'slash'), stat(pitch?.ipouts, 'innings'), stat(pitch?.era, 'rate')]);
  const defense = Object.entries(active.defense ?? {}).flatMap(([team, positions]) =>
    Object.entries(positions).map(([pos, v]) => [h(team), h(pos), stat(v.outs, 'innings'), n(v.po), n(v.a), n(v.e), stat(Number.isFinite(v.po)&&Number.isFinite(v.a)&&Number.isFinite(v.e)&&v.po+v.a+v.e>0?(v.po+v.a)/(v.po+v.a+v.e):null,'slash'), stat(Number.isFinite(v.po)&&Number.isFinite(v.a)&&v.outs>0?27*(v.po+v.a)/v.outs:null,'rate')]));
  const statSeasons = [...career.seasons].reverse();
  const barMetric = isBat ? 'ops' : 'era';
  const score = s => (isBat ? s.bat : s.pitch)?.[barMetric];
  const maximum = Math.max(1, ...career.seasons.map(s => score(s) ?? 0));
  return '<div class="pills"><span class="pill">' + h(career.id) + '</span><span class="pill">' + h(active.year) +
    ' · ' + h(Object.keys(active.clubs).join(' / ')) + '</span><span class="pill">' + h(active.positions.join(' / ') || missing) + '</span></div>' +
    '<p>Born ' + h(career.birth ?? missing) + ' · Debut ' + h(career.debut ?? missing) + ' · Bats / throws ' + h(career.bats ?? missing) + ' / ' + h(career.throws ?? missing) + '</p>' +
    '<div class="form-actions">' + button('profile-compare', 'Compare in ' + active.year, career.id + '/' + active.year) +
    button('watch-player', watched ? 'Remove from watchlist' : 'Add to watchlist', career.id) +
    button('profile-acquisition', 'Draft acquisition', career.id) + '</div>' +
    metrics(profileMetrics) + playerSalaryPanel(career,active.year) + profileAnalytics(career,active,isBat) + savantPanel(career,active) +
    (splits.length ? '<details><summary>' + active.year + ' club splits</summary>' +
      table('Player club splits', ['Club', 'PA', 'HR', 'OPS', 'IP', 'ERA'], splits) + '</details>' : '') +
    (defense.length ? '<details><summary>' + active.year + ' defensive box scores</summary>' +
      table('Defensive box scores', ['Club', 'Position', 'Innings', 'Putouts', 'Assists', 'Errors', 'FPCT', 'RF/9'], defense) + '</details>' : '') +
    '<h3>Career by season</h3>' + table('Career seasons', ['Year', 'Club', 'HR', 'OPS', 'IP', 'ERA', isBat ? 'OPS trend' : 'ERA trend'],
      statSeasons.map(s => [h(s.year), h(Object.keys(s.clubs).join(' / ')), [n(s.bat?.hr), 'numeric'],
        [stat(s.bat?.ops, 'slash'), 'numeric'], [stat(s.pitch?.ipouts, 'innings'), 'numeric'], [stat(s.pitch?.era, 'rate'), 'numeric'],
        Number.isFinite(score(s)) ? '<meter min="0" max="' + maximum + '" value="' + score(s) + '" aria-label="' + s.year + ' ' + barMetric.toUpperCase() +
          ' ' + stat(score(s), isBat ? 'slash' : 'rate') + '"></meter>' : missing]));
}

export function valuationView(season, model, ranks, dirty, entry) {
  const choices = Object.entries(MODEL_METRICS[model.role]);
  const fields = choices.map(([key, label]) => '<label>' + h(label) + ' weight<input name="' + key + '" type="number" min="0" max="100" step="1" value="' +
    (model.weights[key] ?? 0) + '" required></label>').join('');
  const result = ranks ?? scorePlayers(season.players, model);
  return heading('Valuation lab', 'Rank observed ' + season.year + ' performance using your own metric weights.',
    button('save-model', entry ? 'Save changes' : 'Save model') + button('export-model', 'Export ranks and assumptions')) +
    '<form id="model-form" class="panel"><div class="form-fields"><label>Model name<input name="name" value="' + h(model.name) + '" maxlength="80" required></label>' +
    '<label>Role<select name="role">' + roleOptions(model.role) + '</select></label><label>Position<select name="position">' +
    positionOptions(model.position) + '</select></label><label>Minimum ' + (model.role === 'bat' ? 'PA' : 'IP') +
    '<input name="minimum" type="number" min="0" max="' + (model.role === 'bat' ? '4000' : '1333') + '" step="1" value="' +
    (model.role === 'bat' ? model.minimum : model.minimum / 3) + '" required></label>' + fields + '</div>' +
    '<div class="form-actions"><button type="submit" class="primary">Rank players</button><span class="muted" id="rank-status">' +
    (dirty ? 'Run the model to refresh the rankings.' : '') + '</span></div></form>' +
    '<section class="panel"><h2>Rankings</h2><p class="muted">' + n(result.length) +
    ' qualifying players · Showing up to 50. Scores use weighted percentiles.</p>' +
    table('Valuation rankings', ['Rank', 'Player', 'Clubs', 'Score'], result.slice(0, 50).map(({ player, score }, i) =>
      [n(i + 1), playerButton(player), h(Object.keys(player.clubs).join(' / ')), [score.toFixed(1), 'numeric']])) + '</section>';
}

export function franchiseView(season, index) {
  const current = Object.fromEntries(index.franchises.map(t => [t.franchise, t]));
  const clubs = [...season.teams].sort((a, b) => a.name.localeCompare(b.name));
  return heading('Franchise explorer', season.year + ' standings and team records · Includes all 30 current franchises in the latest season.') +
    '<section class="panel"><h2>Clubs in ' + season.year + '</h2>' + table('Season clubs', ['Club', 'League', 'W', 'L', 'Run diff.', 'Lahman salary subtotal', 'Published payroll'],
      clubs.map(t => [button('open-club', t.name, t.id, 'text'), h(t.league + (t.division ? ' ' + t.division : '')),
        [n(t.w), 'numeric'], [n(t.l), 'numeric'], [n(t.rs === null || t.ra === null ? null : t.rs - t.ra), 'numeric'], [usd(t.salary?.total), 'numeric'], [payrollText(t,season.year), 'numeric']])) + payrollNote(season.year) + '</section>' +
    (season.year !== index.seasons.at(-1) ? '<section class="panel"><h2>Current franchise directory</h2><div class="actions">' +
    Object.values(current).map(t => button('franchise-current', t.name, t.id)).join('') + '</div></section>' : '');
}

export function clubView(season, team, history, dates, date) {
  const clubPlayers = season.players.filter(p => Object.hasOwn(p.clubs, team.id));
  const runDiff = team.rs === null || team.ra === null ? null : team.rs - team.ra;
  return heading(team.name, [season.year, team.league + (team.division ? ' ' + team.division : ''), team.park].filter(Boolean).join(' · '),
    button('club-players', 'Filter player database') + button('new-scenario', 'Start a scenario', '', 'primary')) +
    metrics([['Record', team.w + '–' + team.l], ['Runs scored', n(team.rs)], ['Run differential', n(runDiff)],
      ['Season participants', n(clubPlayers.length)], ['Recorded salary subtotal', usd(team.salary?.total)]]) + payrollPanel(team,season.year) +
    '<div class="grid"><section class="panel"><h2>Regular-season club participants</h2><p class="muted">Season appearances and club-specific statistics. Official active and reserve-list membership is unavailable.</p>' +
    table('Club appearances', ['Player', 'Pos.', 'HR', 'OPS', 'IP', 'ERA', 'Reported salary'],
      clubPlayers.map(p => [playerButton(p), h(p.clubs[team.id].join(' / ') || missing),
        [n(clubSample(p, 'bat', team.id)?.hr), 'numeric'], [stat(clubSample(p, 'bat', team.id)?.ops, 'slash'), 'numeric'],
        [stat(clubSample(p, 'pitch', team.id)?.ipouts, 'innings'), 'numeric'],
        [stat(clubSample(p, 'pitch', team.id)?.era, 'rate'), 'numeric'], [usd(p.salary[team.id]), 'numeric']])) +
    '</section><section class="panel"><h2>Franchise history</h2>' +
    (history ? table('Franchise history', ['Year', 'Club', 'W', 'L', 'Published payroll'], [...history].reverse().map(t =>
      [button('historical-club', t.year, t.year + '/' + t.id, 'text'), h(t.name), [n(t.w), 'numeric'], [n(t.l), 'numeric'], [payrollText(t,t.year), 'numeric']])) :
      '<p class="empty">Historical franchise records are temporarily unavailable.</p>') + '</section></div>' +
    (dates ? '<section class="panel"><h2>Dated game appearances</h2><p class="muted">Players who appeared in a regular-season game for this club on the selected date. Multiple games on one date are combined.</p>' +
      '<div class="toolbar"><label for="appearance-date">Game date</label><select id="appearance-date">' +
      Object.keys(dates).reverse().map(d => option(d, d, date)).join('') + '</select></div><div id="appearance-players">' +
      appearancePlayers(season, dates[date]) + '</div></section>' : '');
}

export function appearancePlayers(season, ids) {
  const selected = new Set(ids);
  const rows = season.players.filter(player => selected.has(player.id)).map(player => [playerButton(player)]);
  return table('Game participants', ['Player'], rows);
}
