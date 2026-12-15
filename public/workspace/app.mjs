import {setSavantIds} from './savant.mjs';
import { reportedPayroll, payrollNote, installFinancialDataset, financialSettings, tradeFinancialSummary, parseLedger, readLedger, mergeLedger, saveLedger, clearLedger, ledgerCSV, HEADERS } from './financial-reference.mjs';
import { clearWorkspace, deleteWorkspaceEntry, loadWorkspace, parseWorkspaceBackup, restoreWorkspace, saveWorkspaceEntry } from './storage.mjs';
import { BAT_METRICS, PITCH_METRICS, MODEL_METRICS, scorePlayers, summarizePeriod, transactionStatus } from './analysis.mjs';
import { appearancePlayers, clubView, sourceCredit, comparisonHits, comparisonView, databaseResults, databaseView, defaultModel, defaults, exportPlayers, franchiseView, getMetrics, playerProfile, valuationView } from './research.mjs';
import { compareScenarios, draftForm, financeReport, financeView, lineupReport, newScenario, readFinance, scenarioView, tradeParticipants } from './scenarios.mjs';
import { resources } from './resources.mjs';
import { clubAbbr, clubAbbrList, barChart, compactMoney, clubMark, button, download, fold, h, heading, metrics, n, option, playerButton, stat, table, usd } from './ui.mjs';
import { TRADE_SIDE_LIMIT } from './validation.mjs';

const $ = selector => document.querySelector(selector);
const views = new Set(['overview', 'saved', 'players', 'compare', 'valuation', 'clubs', 'club', 'scenario', 'finance', 'sources', 'settings']);
const DB = defaults();
const comparisonColumns = {
  bat: BAT_METRICS.filter(([key]) => ['pa', 'hr', 'avg', 'obp', 'slg', 'ops', 'iso', 'woba', 'wraa', 'ops_index'].includes(key)).map(([key]) => key),
  pitch: PITCH_METRICS.filter(([key]) => ['ipouts', 'gs', 'so', 'era', 'fip', 'whip', 'kbb_rate', 'k9', 'era_index'].includes(key)).map(([key]) => key),
};
const dataCache = new Map();
const working = new Map();
const appearanceDates = new Map();
let clubDates;
let index, season, team, seasonRequest, profileRequest, toastTimer;
let view = 'overview', entries = new Map(), compare = [], compareRole = 'bat', compareEntry;
let model = defaultModel('bat'), modelEntry, ranks = null;
let activeProfile, activeScenario, pendingBackup;
let profileTab='overview', profileYear=null;
let periodRows = [], periodRole = 'bat', periodQuery = '';
const dialog = $('#dialog');
const content = $('#view');

function data(path) {
  if (!dataCache.has(path)) {
    const result = fetch('/baseball/' + path + '.json').then(response => {
      if (!response.ok) throw new Error('FrontOfficeIQ could not load the baseball data.');
      return response.json();
    }).catch(error => { dataCache.delete(path); throw error; });
    dataCache.set(path, result);
    if (dataCache.size > 14) dataCache.delete(dataCache.keys().next().value);
  }
  return dataCache.get(path);
}

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 5400);
}

function openDialog(title, body, mode='') {
  dialog.className=mode;
  $('#dialog-title').textContent = title;
  $('#dialog-body').innerHTML = body;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function closeDialog() {
  activeProfile = null;
  profileRequest = null;
  profileTab='overview';profileYear=null;
  dialog.close();
}
dialog.addEventListener('close', () => { activeProfile = null; profileRequest = null; pendingBackup = null; });

function activeWatchlist() {
  const selected = entries.get(entries.get('preferences')?.payload.watchlist);
  return selected?.kind === 'watchlist' ? selected : entries.get('watchlist');
}

const watchlist = () => activeWatchlist()?.payload.players ?? [];
const watchlistName = () => activeWatchlist()?.payload.name ?? 'Default watchlist';
const byName = id => index.players.find(row => row[0] === id)?.[1] ?? id;
const seasonTeam = id => season.teams.find(t => t.id === id);
const workspaceKey = () => season.year + '/' + team.id;

function selectTeam(id) {
  team = seasonTeam(id) ?? season.teams.find(t => t.franchise === team?.franchise) ?? season.teams[0];
  const pick = $('#top-club');
  pick.hidden = false;
  pick.textContent = team.name;
  pick.title = team.name;
}

function currentScenario() {
  const key = workspaceKey();
  if (!working.has(key)) working.set(key, { payload: newScenario(season.year, team), entry: null });
  activeScenario = working.get(key);
  return activeScenario;
}

function settingAction(target) {
  document.documentElement.dataset.theme = target === 'light' ? 'light' : 'dark';
}

function open(viewName, focus = true) {
  if (!views.has(viewName) || !season) return;
  closeDialog();
  view = viewName;
  for (const item of document.querySelectorAll('.sidebar [data-view]')) {
    const current = item.dataset.view === view || (view === 'club' && item.dataset.view === 'clubs');
    if (current) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  history.replaceState(null, '', '#' + view);
  render();
  if (focus) { content.focus(); window.scrollTo({ top: 0, behavior: 'instant' }); }
}

async function selectSeason(year, preferredTeam) {
  const key = Symbol();
  seasonRequest = key;
  const next = await data('season/' + year);
  if (seasonRequest !== key) return false;
  season = next;
  $('#season-select').value = year;
  $('#sidebar-release').textContent = next.source?.name ?? 'SABR Lahman 2025';
  $('#season-credit').textContent = next.source?.notice
    ? next.source.notice + ' Release ' + next.source.release + ' · Games through ' + next.source.through
    : 'SABR Lahman 2025 · Season statistics and coverage notes in Data and methods.';
  selectTeam(preferredTeam ?? team?.id);
  if (DB.team && !seasonTeam(DB.team)) DB.team = '';
  DB.page = 1;
  compare = compare.filter(id => season.players.some(p => p.id === id));
  compareEntry = null;
  ranks = null;
  render();
  return true;
}

function updateDatabase() {
  const node = $('#database-results');
  if (node) node.innerHTML = databaseResults(season, DB, compare, watchlist());
}

function dashboard() {
  const recent=[...entries.values()].filter(e=>e.kind==='scenario').sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,4);
  const watched=watchlist().slice(0,6);
  const leaders=[...season.teams].filter(t=>Number.isFinite(t.w)&&Number.isFinite(t.l)&&t.w+t.l>0).sort((a,b)=>b.w/(b.w+b.l)-a.w/(a.w+a.l)).slice(0,6);
  const payrolls=season.teams.map(t=>({team:t,value:reportedPayroll(t,season.year)?.amount})).filter(r=>Number.isFinite(r.value)).sort((a,b)=>b.value-a.value).slice(0,6);
  const topHitters=season.players.filter(p=>Number.isFinite(p.bat?.hr)&&p.bat.pa>0).sort((a,b)=>b.bat.hr-a.bat.hr).slice(0,5);
  const topPitchers=season.players.filter(p=>Number.isFinite(p.pitch?.so)&&p.pitch.ipouts>0).sort((a,b)=>b.pitch.so-a.pitch.so).slice(0,5);
  const quick=[['players','01','Player research','Search and compare performance'],['clubs','02','Franchise explorer','Explore club records and payroll'],['valuation','03','Valuation lab','Build your own ranking model'],['scenario','04','Lineup and moves','Draft roster decisions']];
  return '<section class="dashboard-intro"><span class="eyebrow-ui">FrontOfficeIQ / Research workspace</span>'+heading('Baseball operations dashboard','Research, evaluate and construct · '+season.year+' regular season','<button data-view="players" type="button" class="primary">Research players</button><button data-view="clubs" type="button">Explore franchises</button>')+'</section>'+
    metrics([['Selected season',season.year],['Clubs in season',n(season.teams.length)],['Players in season',n(season.players.length)],['Historical seasons',n(index.seasons.length)],['Selectable metrics',n(BAT_METRICS.length+PITCH_METRICS.length)]])+
    '<div class="quick-grid">'+quick.map(([v,i,t,d])=>'<button class="quick-card" type="button" data-view="'+v+'"><span class="eyebrow-ui">'+i+' / TOOL</span><strong>'+h(t)+'</strong><small>'+h(d)+'</small></button>').join('')+'</div>'+
    '<div class="grid"><section class="panel"><h2>League standings</h2>'+barChart('Winning percentage · top six',leaders.map(t=>({label:t.name,labelHtml:button('open-club',t.name,t.id,'text'),value:t.w/(t.w+t.l)})),v=>v.toFixed(3).replace(/^0/,''),'Selected season · ranked by recorded wins and losses.')+'</section>'+
    '<section class="panel"><h2>League payroll comparison</h2>'+barChart('Published payroll · top six',payrolls.map(r=>({label:r.team.name,labelHtml:button('open-club',r.team.name,r.team.id,'text'),value:r.value})),compactMoney,'Reported payroll only; not CBT or remaining contractual commitments.')+payrollNote(season.year)+'</section></div>'+
    '<div class="grid"><section class="panel"><h2>Home run leaders</h2>'+barChart('Recorded home runs',topHitters.map(p=>({label:p.name,labelHtml:playerButton(p),value:p.bat.hr})))+'</section>'+
    '<section class="panel"><h2>Strikeout leaders</h2>'+barChart('Recorded pitching strikeouts',topPitchers.map(p=>({label:p.name,labelHtml:playerButton(p),value:p.pitch.so})))+'</section></div>'+
    '<div class="grid"><section class="panel"><h2>Saved scenarios</h2>'+(recent.length?'<ul class="rows">'+recent.map(e=>'<li><span>'+h(e.payload.name)+'<small>'+h(clubAbbr(e.payload.team))+' · '+e.payload.season+'</small></span>'+button('open-entry','Open',e.id)+'</li>').join('')+'</ul>':'<p class="empty">Start a club scenario to save lineup and payroll research here.</p>')+
    '<div class="actions">'+button('new-scenario','Start '+team.name+' scenario')+'</div></section><section class="panel"><h2>'+h(watchlistName())+'</h2>'+(watched.length?'<ul class="rows">'+watched.map(id=>'<li><span>'+playerButton({id,name:byName(id)})+'</span></li>').join('')+'</ul>':'<p class="empty">Watch players from the database or career profiles.</p>')+'<button data-view="saved" type="button">Open saved work</button></section></div>';
}

function savedView() {
  const group = (kind, label) => {
    const items = [...entries.values()].filter(e => e.kind === kind).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return '<section class="panel"><h2>' + label + '</h2>' +
      (items.length ? '<ul class="rows">' + items.map(e => '<li><span>' + h(e.payload.name) +
        '<small>' + h(e.payload.season ?? (e.payload.role === 'bat' ? 'Hitters' : 'Pitchers')) + '</small></span>' +
        button('open-entry', 'Open', e.id) + button('delete-entry', 'Delete', e.id) + '</li>').join('') + '</ul>' :
        '<p class="empty">Nothing saved yet.</p>') + '</section>';
  };
  const selectedList = activeWatchlist()?.id ?? 'watchlist';
  const namedLists = [...entries.values()].filter(e => e.kind === 'watchlist' && e.id !== 'watchlist')
    .sort((a, b) => a.payload.name.localeCompare(b.payload.name));
  const listOptions = option('watchlist', 'Default watchlist', selectedList) + namedLists.map(e => option(e.id, e.payload.name, selectedList)).join('');
  const watchlistControls = '<div class="toolbar"><label>Active watchlist<select id="active-watchlist">' + listOptions +
    '</select></label>' + button('edit-watchlist', 'New watchlist') + (selectedList === 'watchlist' ? '' :
    button('edit-watchlist', 'Rename watchlist', selectedList) + button('delete-entry', 'Delete watchlist', selectedList)) + '</div>';
  return heading('Saved work', 'Your work is saved in this browser.',
    [...entries.values()].filter(e => e.kind === 'scenario').length >= 2 ? button('compare-scenarios', 'Compare scenarios') : '') +
    '<div class="grid">' + group('scenario', 'Scenarios') + group('comparison', 'Comparisons') + group('model', 'Valuation models') + '</div>' +
    '<section class="panel"><h2>Watchlists</h2>' + watchlistControls + (watchlist().length ?
      '<ul class="rows">' + watchlist().map(id => '<li><span>' + playerButton({ id, name: byName(id) }) + '</span>' +
        button('watch-player', 'Remove', id) + '</li>').join('') + '</ul>' : '<p class="empty">No watched players yet.</p>') + '</section>';
}

function settingsView() {
  const pref = entries.get('preferences')?.payload.theme ?? 'dark';
  return heading('Settings', 'Set your theme and manage work saved in this browser.') +
    '<div class="grid"><section class="panel"><h2>Preferences</h2><label>Theme<select id="theme-select">' +
    option('dark', 'Dark', pref) + option('light', 'Light', pref) + '</select></label></section>' +
    '<section class="panel"><h2>Browser storage</h2><div class="actions">' +
    button('export-workspace', 'Export saved work') + button('import-workspace-dialog', 'Import backup') + button('clear-workspace-dialog', 'Clear saved work', '', 'danger') +
    '<a class="button" href="/privacy.html">Privacy</a></div></section></div>' + financialSettings();
}

function render() {
  if (!season) return;
  switch (view) {
    case 'overview': content.innerHTML = dashboard(); break;
    case 'saved': content.innerHTML = savedView(); break;
    case 'players': content.innerHTML = databaseView(season, DB); updateDatabase(); break;
    case 'compare': content.innerHTML = comparisonView(season, compare, compareRole, comparisonColumns); break;
    case 'valuation': content.innerHTML = valuationView(season, model, ranks, false, modelEntry); break;
    case 'clubs': content.innerHTML = franchiseView(season, index); break;
    case 'club': {
      const current = team;
      const year = season.year;
      const key = year + '-' + current.id;
      clubDates = null;
      content.innerHTML = clubView(season, current, null);
      const appearanceData = season.source?.name === 'Retrosheet' ? data('appearances/' + key).catch(() => null) : null;
      Promise.all([data('franchise/' + current.franchise).catch(() => null), appearanceData]).then(([records, dates]) => {
        if (view !== 'club' || current !== team || year !== season.year) return;
        clubDates = dates;
        const date = appearanceDates.get(key) ?? Object.keys(dates ?? {}).at(-1);
        content.innerHTML = clubView(season, current, records, dates, date);
      });
      break;
    }
    case 'scenario': { const s = currentScenario(); content.innerHTML = scenarioView(season, team, s.payload, s.entry); break; }
    case 'finance': { const s = currentScenario(); content.innerHTML = financeView(team, s.payload, s.entry, season.players); break; }
    case 'sources': content.innerHTML = resources(index); break;
    case 'settings': content.innerHTML = settingsView(); break;
  }
}

function save(kind, payload, existing, id = existing?.id ?? crypto.randomUUID()) {
  const result = saveWorkspaceEntry(id, kind, payload, existing?.revision ?? 0);
  entries = result.entries;
  return result.entry;
}

function savePreferences(changes) {
  const current = entries.get('preferences');
  return save('preferences', { theme: 'dark', ...current?.payload, ...changes }, current, 'preferences');
}

async function toggleWatch(id) {
  const list = watchlist();
  const watched = list.includes(id);
  if (!watched && list.length >= 150) { toast('Your watchlist is full. Remove a player before adding another.'); return; }
  const current = activeWatchlist();
  await save('watchlist', { ...current?.payload, players: watched ? list.filter(p => p !== id) : [...list, id] }, current, current?.id ?? 'watchlist');
  if (activeProfile && dialog.open) renderActiveProfile();
  if (view === 'players') updateDatabase();
  if (view === 'saved' || view === 'overview') render();
  toast((watched ? 'Removed from ' : 'Added to ') + watchlistName() + '.');
}

function renderActiveProfile(){
  if(!activeProfile)return;
  $('#dialog-body').innerHTML=playerProfile(activeProfile,profileYear??season.year,watchlist().includes(activeProfile.id),profileTab);
}
function switchProfileTab(value){
  if(!activeProfile||!['overview','analytics','contract','defense','career'].includes(value))return;
  profileTab=value;
  for(const el of dialog.querySelectorAll('[data-profile-tab]'))el.setAttribute('aria-pressed',String(el.dataset.profileTab===value));
  for(const el of dialog.querySelectorAll('[data-profile-panel]'))el.hidden=el.dataset.profilePanel!==value;
  dialog.querySelector('[data-profile-tab="'+value+'"]')?.focus();
}
async function openProfile(id) {
  const token = Symbol();
  profileRequest = token;
  activeProfile=null;profileTab='overview';profileYear=season.year;
  openDialog(byName(id), '<p role="status">Loading career records…</p>','profile-dialog');
  try {
    const career = (await data('career/' + id.slice(0, 2)))[id];
    if (!career) throw new Error('This player profile is unavailable.');
    if (profileRequest !== token || !dialog.open) return;
    activeProfile = career;
    $('#dialog-title').textContent = career.name;
    profileYear=career.seasons.find(s=>s.year===profileYear)?.year??career.seasons.at(-1).year;
    renderActiveProfile();
  } catch (error) {
    if (profileRequest === token && dialog.open) $('#dialog-body').innerHTML = '<p>' + h(error.message) + '</p>';
  }
}

function toggleCompare(id) {
  if (compare.includes(id)) compare = compare.filter(p => p !== id);
  else if (compare.length >= 4) { toast('Remove a player before adding another to this comparison.'); return; }
  else {
    if (!compare.length) {
      const player = season.players.find(p => p.id === id);
      compareRole = player?.pitch && !player.bat?.ab ? 'pitch' : 'bat';
    }
    compare = [...compare, id];
  }
  if (view === 'players') { updateDatabase(); toast(compare.includes(id) ? 'Added to player comparison.' : 'Removed from player comparison.'); }
  if (view === 'compare') render();
}

function globalSearch() {
  activeProfile = null;
  openDialog('Search players and clubs',
    '<label>Player or franchise<input id="global-query" type="search" placeholder="Search all covered seasons"></label><div id="global-results" aria-live="polite"><p class="empty">Search by name, club or player ID. Press Escape to close.</p></div>','dialog-search');
  $('#global-query').focus();
}

function renderSearch(text) {
  const q = fold(text);
  if (!q) { $('#global-results').innerHTML = ''; return; }
  const hits = index.players.filter(p => fold(p[1]).includes(q) || p[0].includes(q))
    .sort((a, b) => Number(!fold(a[1]).startsWith(q)) - Number(!fold(b[1]).startsWith(q)) || b[3] - a[3]).slice(0, 8);
  const teams = index.franchises.filter(t => fold(t.name).includes(q) || fold(t.id) === q).slice(0, 5);
  $('#global-results').innerHTML = hits.length || teams.length ?
    (teams.length?'<section class="search-results-group"><h3>Franchises</h3><ul class="rows">'+teams.map(t=>'<li>'+clubMark(t.id)+'<span>'+button('franchise-current',t.name,t.id,'text')+'</span></li>').join('')+'</ul></section>':'')+
    (hits.length?'<section class="search-results-group"><h3>Players</h3><ul class="rows">'+hits.map(([id,name,first,last])=>'<li><span>'+playerButton({id,name})+'<small>'+first+'–'+last+'</small></span></li>').join('')+'</ul></section>':'') :
    '<p class="empty">No matching players or clubs.</p>';
}

async function openEntry(id) {
  const entry = entries.get(id);
  if (!entry) return;
  const p = entry.payload;
  if (entry.kind === 'scenario') {
    if (season.year !== p.season && !(await selectSeason(p.season, p.team))) return;
    selectTeam(p.team);
    working.set(workspaceKey(), { payload: structuredClone(p), entry });
    open('scenario');
  }
  if (entry.kind === 'comparison') {
    if (season.year !== p.season && !(await selectSeason(p.season))) return;
    compare = [...p.players];
    compareRole = p.role;
    comparisonColumns[p.role] = [...p.columns];
    compareEntry = entry;
    open('compare');
  }
  if (entry.kind === 'model') {
    model = structuredClone(p);
    modelEntry = entry;
    ranks = null;
    open('valuation');
  }
}

async function saveScenario(copy) {
  const current = currentScenario();
  if ($('#scenario-name')) current.payload.name = $('#scenario-name').value.trim();
  if ($('#finance-form')) {
    const next = readFinance($('#finance-form'), current.payload.finance);
    if (!next) return;
    current.payload.finance = next;
  }
  if (!current.payload.name) { toast('Enter a scenario name.'); return; }
  if (copy) current.payload.name = (current.payload.name.slice(0, 72) + ' copy').slice(0, 80);
  current.entry = await save('scenario', current.payload, copy ? null : current.entry);
  render();
  toast('Scenario saved in this browser.');
}

function openDraft(initial) {
  const current = currentScenario();
  if (current.payload.drafts.length >= 12) { toast('This scenario has reached its transaction draft limit.'); return; }
  openDialog('Draft a transaction', draftForm(season, team, initial),'wide-dialog');
  updateTradeParticipants($('#draft-form'));
}

function draftInputs(form) {
  const fields = new FormData(form);
  const { kind, player, from, to, label, note } = Object.fromEntries(fields);
  const draft = { kind, player, from, to, label, note };
  if (kind === 'trade') {
    draft.tradeOut = fields.getAll('tradeOut');
    draft.tradeIn = fields.getAll('tradeIn');
  }
  return draft;
}

function updateTradeParticipants(form) {
  $('#trade-participants').innerHTML = tradeParticipants(season, draftInputs(form));
  updateDraftStatus(form);
}

function updateDraftStatus(form) {
  const result = transactionStatus(draftInputs(form));
  $('#draft-status').innerHTML = '<p class="notice"><strong>' + h(result.status) + '</strong> · ' + h(result.reason) + '</p>' + tradeFinancialSummary(draftInputs(form),season);
}

function readModel() {
  const form = $('#model-form');
  if (!form || !form.reportValidity()) return null;
  const fields = new FormData(form);
  const role = fields.get('role');
  const weights = Object.fromEntries(Object.keys(MODEL_METRICS[role]).map(key => [key, Number(fields.get(key))]));
  if (!Object.values(weights).some(value => value > 0)) { toast('Set at least one weight above zero.'); return null; }
  const name = fields.get('name').trim();
  if (!name) { toast('Enter a model name.'); return null; }
  return { name, role, weights, position: fields.get('position'), minimum: Number(fields.get('minimum')) * (role === 'bat' ? 1 : 3) };
}

function changeFinanceYears(add) {
  const current = currentScenario().payload;
  const next = readFinance($('#finance-form'), current.finance);
  if (!next) return;
  if (add && next.contract.length < 20) next.contract.push({ salary: null, war: null });
  if (!add && next.contract.length > 1) next.contract.pop();
  current.finance = next;
  render();
}

function toggleColumn(columns, role, key, on) {
  columns[role] = on ? [...new Set([...columns[role], key])] : columns[role].filter(column => column !== key);
}

function updatePlayerFilters(form) {
  const { query, team: clubId, role, position, minimum, minAge, maxAge } = Object.fromEntries(new FormData(form));
  const changedRole = DB.role !== role;
  Object.assign(DB, { query, team: clubId, role, position, minimum: Math.max(0, Number(minimum)), page: 1,
    minAge: minAge === '' ? null : Number(minAge), maxAge: maxAge === '' ? null : Number(maxAge) });
  if (changedRole) {
    DB.sort = role === 'bat' ? 'pa' : 'ipouts';
    DB.desc = true;
    render();
  } else updateDatabase();
}

const actions = {
  'global-search': globalSearch,
  'close-dialog': closeDialog,
  'profile-tab': switchProfileTab,
  profile: openProfile,
  'open-club': id => { selectTeam(id); open('club'); },
  'franchise-current': async id => { if (await selectSeason(index.seasons.at(-1), id)) open('club'); },
  'historical-club': async value => { const [year, id] = value.split('/'); if (await selectSeason(Number(year), id)) open('club'); },
  'club-players': () => { DB.team = team.id; DB.page = 1; open('players'); },
  'new-scenario': () => open('scenario'),
  'save-scenario': () => saveScenario(false),
  'copy-scenario': () => saveScenario(true),
  'draft-dialog': () => openDraft(),
  'show-draft': value => {
    const d = currentScenario().payload.drafts[Number(value)];
    const result = transactionStatus(d);
    const sides = [[d.from, d.tradeOut], [d.to, d.tradeIn]].filter(([, players]) => players?.length)
      .map(([club, players]) => '<section class="trade-side"><h3>'+clubMark(club)+' '+h(seasonTeam(club)?.name ?? club)+'</h3><ul>' +
        players.map(id => '<li>' + h(byName(id)) + '</li>').join('') + '</ul></section>').join('');
    openDialog(d.label || (d.player ? byName(d.player) : 'Transaction draft'), '<p><strong>' + h(result.status) +
      '</strong> · ' + h(result.reason) + '</p>' + (sides?'<div class="trade-sides">'+sides+'</div>':'') + tradeFinancialSummary(d,season) + '<p>' + h(d.note) + '</p>','wide-dialog');
  },
  'remove-draft': value => { currentScenario().payload.drafts.splice(Number(value), 1); render(); },
  'profile-acquisition': id => { open('scenario'); openDraft({ player: season.players.some(p => p.id === id) ? id : '', label: byName(id), kind: 'trade', from: '', to: team.id }); },
  'add-contract-year': () => changeFinanceYears(true),
  'remove-contract-year': () => changeFinanceYears(false),
  'export-players': () => exportPlayers(season, DB),
  'sort-players': key => {
    DB.desc = DB.sort === key ? !DB.desc : key !== 'name';
    DB.sort = key;
    DB.page = 1;
    updateDatabase();
    document.querySelector('[data-action="sort-players"][data-value="' + key + '"]')?.focus();
  },
  'page-players': value => { DB.page += Number(value); updateDatabase(); },
  'toggle-compare': toggleCompare,
  'watch-player': toggleWatch,
  'profile-compare': async value => {
    const [id, year] = value.split('/');
    if (season.year !== Number(year) && !(await selectSeason(Number(year)))) return;
    if (!compare.includes(id)) toggleCompare(id);
    open('compare');
  },
  'period-comparison': () => {
    periodRows = compare.map(id => ({ id, start: season.year, end: season.year, career: false }));
    periodRole = compareRole;
    periodQuery = '';
    renderPeriodForm();
  },
  'add-period-player': id => {
    if (periodRows.length >= 4) return;
    periodRows.push({ id, start: season.year, end: season.year, career: true });
    periodQuery = '';
    renderPeriodForm();
    $('#period-player-search').focus();
  },
  'remove-period-player': index => {
    periodRows.splice(Number(index), 1);
    renderPeriodForm();
    $('#period-player-search').focus();
  },
  'save-comparison': () => {
    const initial = compareEntry?.payload.name ?? compare.slice(0, 2).map(byName).join(' / ');
    openDialog('Save comparison', '<form id="compare-save"><label>Name<input required maxlength="80" name="name" value="' +
      h(initial.slice(0, 80)) + '"></label><div class="form-actions"><button class="primary">Save</button></div></form>');
  },
  'save-model': async () => {
    const next = readModel();
    if (!next) return;
    modelEntry = await save('model', next, modelEntry);
    model = next;
    ranks = scorePlayers(season.players, model);
    render();
    toast('Valuation model saved.');
  },
  'export-model': () => {
    const next = readModel();
    if (!next) return;
    const report = { season: season.year, source: sourceCredit(season), model: next,
      rankings: scorePlayers(season.players, next).map(r => ({ id: r.player.id, name: r.player.name, score: r.score })) };
    download('frontofficeiq-valuation-' + season.year + '.json', JSON.stringify(report, null, 2), 'application/json');
  },
  'open-entry': openEntry,
  'edit-watchlist': id => {
    const name = entries.get(id)?.payload.name ?? '';
    openDialog(id ? 'Rename watchlist' : 'New watchlist', '<form id="watchlist-form" data-id="' + h(id) + '">' +
      '<label>Watchlist name<input required maxlength="80" name="name" value="' + h(name) + '"></label>' +
      '<div class="form-actions"><button type="submit" class="primary">Save watchlist</button></div></form>');
  },
  'delete-entry': id => {
    const e = entries.get(id);
    openDialog('Delete saved ' + e.kind, '<p>' + h(e.payload.name) + ' will be removed from your saved work.</p><div class="form-actions">' +
      button('confirm-delete-entry', 'Delete saved entry', id, 'danger') + '</div>');
  },
  'confirm-delete-entry': id => {
    const entry = entries.get(id);
    entries = deleteWorkspaceEntry(id, entry.revision);
    for (const draft of working.values()) if (draft.entry?.id === id) draft.entry = null;
    if (compareEntry?.id === id) compareEntry = null;
    if (modelEntry?.id === id) modelEntry = null;
    closeDialog();
    render();
    toast('Saved entry deleted.');
  },
  'financial-template': () => download('frontofficeiq-financial-template.csv', HEADERS.join(',')+'\r\n', 'text/csv;charset=utf-8'),
  'financial-import': async () => {
    const file=$('#financial-file').files[0];
    if(file&&file.size>1500000)throw Error('CSV exceeds 1.5 MB.');
    const raw=$('#financial-csv').value.trim() || (file?await file.text():'');
    const records=parseLedger(raw,new Set(index.players.map(p=>p[0])));
    const before=readLedger(), after=mergeLedger(before,records);
    if(!window.confirm('Import '+records.length+' user-supplied financial records? Matching local keys will be replaced; published data is unchanged.'))return;
    saveLedger(after);render();toast('Financial ledger saved: '+after.length+' records.');
  },
  'financial-export': () => download('frontofficeiq-financial-ledger.csv',ledgerCSV(readLedger()),'text/csv;charset=utf-8'),
  'financial-clear': () => {if(window.confirm('Remove imported financial records from this browser? Published records are unchanged.')){clearLedger();render();toast('Local financial ledger cleared.');}},
  'export-workspace': () => {
    const saved = [...loadWorkspace().values()];
    download('frontofficeiq-workspace.json', JSON.stringify({ version: 1, entries: saved }, null, 2), 'application/json');
  },
  'compare-scenarios': () => {
    const saved = [...entries.values()].filter(entry => entry.kind === 'scenario');
    const choices = selected => saved.map(entry => option(entry.id,
      entry.payload.name + ' · ' + clubAbbr(entry.payload.team) + ' ' + entry.payload.season, selected)).join('');
    openDialog('Compare saved scenarios', '<div class="form-fields"><label>First scenario<select id="compare-scenario-first">' +
      choices(saved[0].id) + '</select></label><label>Second scenario<select id="compare-scenario-second">' +
      choices(saved[1].id) + '</select></label></div><div id="scenario-comparison"></div>');
    updateScenarioComparison();
  },
  'import-workspace-dialog': () => {
    pendingBackup = null;
    openDialog('Import a workspace backup', '<label for="backup-file">FrontOfficeIQ JSON export</label>' +
      '<input type="file" id="backup-file" accept=".json,application/json">' +
      '<p id="backup-status" role="status">Select an export to preview its contents.</p>' +
      '<div class="form-actions"><button type="button" data-action="import-backup" disabled>Add missing entries</button>' +
      '<button type="button" data-action="replace-backup-dialog" class="danger" disabled>Replace saved work</button></div>');
  },
  'import-backup': () => {
    if (!pendingBackup) return;
    const count = entries.size;
    entries = restoreWorkspace(pendingBackup);
    settingAction(entries.get('preferences')?.payload.theme);
    closeDialog();
    render();
    toast(Math.max(0, entries.size - count) + ' saved entries added.');
  },
  'replace-backup-dialog': () => {
    if (!pendingBackup) return;
    openDialog('Replace saved work', '<p>This replaces every saved entry in this browser with this backup. Export your current work first if you need to keep a copy.</p>' +
      '<div class="form-actions">' + button('replace-backup', 'Replace saved work', '', 'danger') + '</div>');
  },
  'replace-backup': () => {
    if (!pendingBackup) return;
    entries = restoreWorkspace(pendingBackup, true);
    resetWorkingState();
    closeDialog();
    render();
    toast('Workspace restored from backup.');
  },
  'clear-workspace-dialog': () => openDialog('Clear saved work',
    '<p>This will remove FrontOfficeIQ scenarios, comparisons, models, your watchlist and your theme from this browser.</p>' +
    '<div class="form-actions">' + button('clear-workspace', 'Clear saved work', '', 'danger') + '</div>'),
  'clear-workspace': () => {
    clearWorkspace();
    entries.clear();
    resetWorkingState();
    closeDialog();
    render();
    toast('Saved work cleared from this browser.');
  },
};

function renderPeriodForm() {
  const slots = periodRows.map((period, index) => {
    const suffix = String(index + 1);
    const selection = period.career ? ' checked' : '';
    const disabled = period.career ? ' disabled' : '';
    return '<fieldset class="form-fields"><legend>' + h(byName(period.id)) + '</legend>' +
      '<label><span><input type="checkbox" name="career-' + suffix + '" data-period="' + index + '"' + selection + '> Entire career</span></label>' +
      '<label>First season<input name="start-' + suffix + '" type="number" min="' + indexYears()[0] + '" max="' + indexYears()[1] +
      '" value="' + h(period.start) + '" data-period="' + index + '" required' + disabled + '></label>' +
      '<label>Last season<input name="end-' + suffix + '" type="number" min="' + indexYears()[0] + '" max="' + indexYears()[1] +
      '" value="' + h(period.end) + '" data-period="' + index + '" required' + disabled + '></label>' +
      button('remove-period-player', 'Remove ' + byName(period.id), index) + '</fieldset>';
  }).join('');
  openDialog('Compare careers or periods', '<form id="period-form"><label>Search historical players<input type="search" id="period-player-search" value="' +
    h(periodQuery) + '"></label><div id="period-player-results"></div><label>Metric group<select id="period-role">' +
    option('bat', 'Hitters', periodRole) + option('pitch', 'Pitchers', periodRole) + '</select></label>' +
    slots + '<div class="form-actions"><button type="submit" class="primary"' + (periodRows.length < 2 ? ' disabled' : '') +
    '>Compare periods</button></div><div id="period-results" aria-live="polite"></div></form>');
  renderPeriodHits();
}

const indexYears = () => [index.seasons[0], index.seasons.at(-1)];

function renderPeriodHits() {
  const q = fold(periodQuery);
  const output = $('#period-player-results');
  if (periodRows.length >= 4) {
    output.textContent = 'Remove a selection to add another player or period.';
    return;
  }
  const matches = q ? index.players.filter(p => fold(p[1]).includes(q)).slice(0, 8) : [];
  output.innerHTML = matches.map(([id, name, first, last]) =>
    button('add-period-player', name + ' · ' + first + '–' + last, id)).join(' ') ||
    (q ? '<p class="muted">No matching players.</p>' : '<p class="muted">Add two to four players or periods.</p>');
}

async function renderPeriodComparison(form) {
  const input = new FormData(form);
  const selections = periodRows.map((period, i) => {
    const suffix = String(i + 1);
    const [from, to] = period.career ? indexYears() : [Number(input.get('start-' + suffix)), Number(input.get('end-' + suffix))];
    return { ...period, from, to };
  });
  if (selections.some(p => p.from > p.to)) { toast('The first season must be at or before the last season.'); return; }
  const role = periodRole;
  const careers = await Promise.all(selections.map(p => data('career/' + p.id.slice(0, 2)).then(bucket => bucket[p.id])));
  if (form !== $('#period-form') || role !== periodRole) return;
  const periods = careers.map((career, i) => summarizePeriod(career, role, selections[i].from, selections[i].to));
  const sample = ['Recorded seasons', ...periods.map(p => h(p.years.join(', ') || 'None'))];
  const clubs = ['Clubs', ...periods.map(p => h(clubAbbrList(p.clubs) || '—'))];
  const values = getMetrics(role).map(([key, label, unit]) => [label, ...periods.map(p => [stat(p.stats[key], unit), 'numeric'])]);
  $('#period-results').innerHTML =
    '<p class="muted">Rates are rebuilt from recorded totals. Period FIP is weighted by innings. Figures lack era and park adjustments.</p>' +
    table('Career and period comparison', ['Metric', ...selections.map((p, i) => careers[i].name + ' · ' + (p.career ? 'Career' : p.from + '–' + p.to))],
      [sample, clubs, ...values]);
}

function resetWorkingState() {
  working.clear();
  activeScenario = null;
  compare = [];
  compareEntry = null;
  model = defaultModel('bat');
  modelEntry = null;
  ranks = null;
  settingAction(entries.get('preferences')?.payload.theme);
}

function updateScenarioComparison() {
  const first = entries.get($('#compare-scenario-first').value);
  const second = entries.get($('#compare-scenario-second').value);
  $('#scenario-comparison').innerHTML = first.id === second.id
    ? '<p class="notice">Choose two different scenarios.</p>'
    : compareScenarios([first, second], (id, year) => year === season.year ? seasonTeam(id)?.name ?? id : id);
}

async function previewBackup(input) {
  pendingBackup = null;
  const status = $('#backup-status');
  const buttons = [...dialog.querySelectorAll('[data-action="import-backup"], [data-action="replace-backup-dialog"]')];
  for (const control of buttons) control.disabled = true;
  const file = input.files[0];
  if (!file) return;
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error('Choose a workspace backup under 10 MB.');
    const parsed = parseWorkspaceBackup(await file.text(), index.seasons);
    if (input !== $('#backup-file') || file !== input.files[0]) return;
    const conflicts = [...parsed.keys()].filter(id => entries.has(id)).length;
    pendingBackup = parsed;
    status.textContent = parsed.size + ' entries in the backup. ' + conflicts + ' match IDs already saved.';
    for (const control of buttons) control.disabled = false;
  } catch (error) {
    if (input === $('#backup-file') && file === input.files[0]) status.textContent = error.message;
  }
}

document.addEventListener('click', async event => {
  const node = event.target.closest('button');
  if (!node || node.disabled) return;
  if (node.dataset.view) { open(node.dataset.view); return; }
  const action = actions[node.dataset.action];
  if (!action) return;
  try {
    node.disabled = true;
    await action(node.dataset.value);
  } catch (error) { toast(error.message); }
  finally { node.disabled = false; }
});

document.addEventListener('input', event => {
  const target = event.target;
  if (target.id === 'global-query') renderSearch(target.value);
  if (target.id === 'period-player-search') { periodQuery = target.value; renderPeriodHits(); }
  if (target.id === 'compare-search') $('#compare-hits').innerHTML = comparisonHits(season, target.value, compare);
  if (target.form?.id === 'player-filters' && target.name === 'query') updatePlayerFilters(target.form);
  if (target.id === 'scenario-name') currentScenario().payload.name = target.value;
  if(target.dataset.weightSlider){const field=target.form.elements.namedItem(target.dataset.weightSlider);if(field)field.value=target.value;}
  if(target.dataset.weightNumber){const slider=target.form.querySelector('[data-weight-slider="'+target.dataset.weightNumber+'"]');if(slider)slider.value=target.value;}
  if (target.form?.id === 'model-form' && $('#rank-status')) $('#rank-status').textContent = 'Run the model to refresh the rankings.';
  if (target.form?.id === 'draft-form') updateDraftStatus(target.form);
});

document.addEventListener('change', async event => {
  const t = event.target;
  try {
    if(t.id==='profile-season'&&activeProfile){profileYear=Number(t.value);renderActiveProfile();$('#profile-season')?.focus();}
    if (t.id === 'season-select') {
      try { await selectSeason(Number(t.value)); } catch (error) { t.value = season.year; throw error; }
    }
    if (t.id === 'period-role') periodRole = t.value;
    if (t.dataset.period !== undefined) {
      const row = periodRows[Number(t.dataset.period)];
      const field = t.name.split('-')[0];
      row[field] = field === 'career' ? t.checked : t.value;
      if (field === 'career') {
        const inputs = t.closest('fieldset').querySelectorAll('input[type="number"]');
        for (const input of inputs) input.disabled = t.checked;
      }
    }
    if (t.id === 'backup-file') await previewBackup(t);
    if (t.id === 'active-watchlist') {
      savePreferences({ watchlist: t.value });
      render();
      $('#active-watchlist').focus();
    }
    if (t.form?.id === 'draft-form' && ['kind', 'from', 'to'].includes(t.name)) updateTradeParticipants(t.form);
    if (['compare-scenario-first', 'compare-scenario-second'].includes(t.id)) updateScenarioComparison();
    if (t.id === 'appearance-date' && clubDates) {
      appearanceDates.set(season.year + '-' + team.id, t.value);
      $('#appearance-players').innerHTML = appearancePlayers(season, clubDates[t.value]);
    }
    if (t.form?.id === 'player-filters' && t.name !== 'query') updatePlayerFilters(t.form);
    if (t.dataset.dbColumn) { toggleColumn(DB.columns, DB.role, t.dataset.dbColumn, t.checked); updateDatabase(); }
    if (t.dataset.compareColumn) {
      toggleColumn(comparisonColumns, compareRole, t.dataset.compareColumn, t.checked);
      render();
      const restored = document.querySelector('[data-compare-column="' + t.dataset.compareColumn + '"]');
      if (restored) { restored.closest('details').open = true; restored.focus(); }
    }
    if (t.id === 'comparison-role') { compareRole = t.value; render(); }
    if (t.form?.id === 'model-form' && t.name === 'role') { model = defaultModel(t.value); modelEntry = null; ranks = null; render(); }
    if (t.dataset.lineup !== undefined || t.id === 'starter') {
      const { payload } = currentScenario();
      if (t.id === 'starter') payload.pitcher = t.value;
      else payload.lineup[Number(t.dataset.lineup)][t.dataset.field] = t.value;
      $('#lineup-report').innerHTML = lineupReport(season, payload);
    }
    if (t.form?.id === 'finance-form' && t.form.checkValidity()) {
      const { payload } = currentScenario();
      payload.finance = readFinance(t.form, payload.finance);
      $('#finance-report').innerHTML = financeReport(payload.finance, team, season.year, season.players);
    }
    if (t.id === 'theme-select') {
      savePreferences({ theme: t.value });
      settingAction(t.value);
      toast('Theme saved.');
    }
  } catch (error) { toast(error.message); }
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (!['player-filters', 'draft-form', 'model-form', 'finance-form', 'compare-save', 'period-form', 'watchlist-form'].includes(form.id)) return;
  event.preventDefault();
  const submit = event.submitter;
  if (submit) submit.disabled = true;
  try {
    if (form.id === 'player-filters') updatePlayerFilters(form);
    if (form.id === 'draft-form') {
      const draft = draftInputs(form);
      const tradeCounts = [draft.tradeOut?.length ?? 0, draft.tradeIn?.length ?? 0];
      if (tradeCounts.some(count => count > TRADE_SIDE_LIMIT)) { toast('Choose up to ' + TRADE_SIDE_LIMIT + ' players on each side.'); return; }
      if (!draft.player && !draft.label.trim() && !tradeCounts.some(Boolean)) { toast('Choose a player or enter a target label.'); return; }
      currentScenario().payload.drafts.push(draft);
      closeDialog();
      render();
      toast('Transaction draft added. Save the scenario to keep it in this browser.');
    }
    if (form.id === 'model-form') {
      const next = readModel();
      if (next) { model = next; ranks = scorePlayers(season.players, model); render(); }
    }
    if (form.id === 'finance-form') {
      const { payload } = currentScenario();
      const next = readFinance(form, payload.finance);
      if (next) { payload.finance = next; $('#finance-report').innerHTML = financeReport(next, team, season.year, season.players); }
    }
    if (form.id === 'period-form') await renderPeriodComparison(form);
    if (form.id === 'watchlist-form') {
      const name = new FormData(form).get('name').trim();
      const current = entries.get(form.dataset.id);
      if (!name) { toast('Enter a watchlist name.'); return; }
      const usedName = name.toLowerCase() === 'default watchlist' || [...entries.values()].some(e =>
        e.kind === 'watchlist' && e.id !== current?.id && e.payload.name?.toLowerCase() === name.toLowerCase());
      if (usedName) { toast('Choose a different watchlist name.'); return; }
      const next = save('watchlist', { name, players: current?.payload.players ?? [] }, current);
      if (!current) savePreferences({ watchlist: next.id });
      closeDialog();
      render();
      toast('Watchlist saved.');
    }
    if (form.id === 'compare-save') {
      const name = new FormData(form).get('name').trim();
      if (!name) { toast('Enter a comparison name.'); return; }
      compareEntry = await save('comparison',
        { name, season: season.year, role: compareRole, players: compare, columns: comparisonColumns[compareRole] }, compareEntry);
      closeDialog();
      toast('Comparison saved.');
    }
  } catch (error) { toast(error.message); }
  finally { if (submit) submit.disabled = false; }
});

document.addEventListener('keydown', event => {
  if (event.key === '/' && !event.target.matches('input,textarea,select') && !dialog.open) {
    event.preventDefault();
    globalSearch();
  }
});

async function start() {
  try {
    index = await data('index');
    try {setSavantIds((await data('mlbam-map')).ids);} catch(error){console.warn('Savant player ID crosswalk unavailable',error.message);}
    try { installFinancialDataset(await data('financial-records'),new Map(index.players.map(p=>[p[0],p[1]]))); } catch(error) { console.warn('Optional salary snapshot unavailable',error.message); }
    try { entries = loadWorkspace(); } catch (error) { toast(error.message); }
    settingAction(entries.get('preferences')?.payload.theme);
    $('#season-select').innerHTML = [...index.seasons].reverse().map(year => option(year, year, index.seasons.at(-1))).join('');
    await selectSeason(index.seasons.at(-1), 'SFN');
    const initial = location.hash.slice(1);
    open(initial === 'account' ? 'settings' : views.has(initial) ? initial : 'overview', false);
  } catch (error) {
    content.innerHTML = '<p role="alert">' + h(error.message) + '</p><div class="form-actions"><a class="button" href="/">Return home</a></div>';
  }
}
start();
