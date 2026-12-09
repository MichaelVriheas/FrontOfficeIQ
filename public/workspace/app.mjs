import { BAT_METRICS, PITCH_METRICS, MODEL_METRICS, scorePlayers, transactionStatus } from './analysis.mjs';
import { clubView, comparisonHits, comparisonView, databaseResults, databaseView, defaultModel, defaults, exportPlayers, franchiseView, playerProfile, valuationView } from './research.mjs';
import { draftForm, financeReport, financeView, lineupReport, newScenario, readFinance, scenarioView } from './scenarios.mjs';
import { resources } from './resources.mjs';
import { button, download, fold, h, heading, metrics, n, option, playerButton, usd } from './ui.mjs';

const $ = selector => document.querySelector(selector);
const views = new Set(['overview', 'saved', 'players', 'compare', 'valuation', 'clubs', 'club', 'scenario', 'finance', 'sources', 'account']);
const DB = defaults();
const comparisonColumns = {
  bat: BAT_METRICS.filter(([key]) => ['pa', 'hr', 'avg', 'obp', 'slg', 'ops', 'iso'].includes(key)).map(([key]) => key),
  pitch: PITCH_METRICS.filter(([key]) => ['ipouts', 'gs', 'so', 'era', 'whip', 'kbb_rate'].includes(key)).map(([key]) => key),
};
const dataCache = new Map();
const working = new Map();
let index, season, team, me, seasonRequest, profileRequest, toastTimer;
let view = 'overview', entries = new Map(), compare = [], compareRole = 'bat', compareEntry;
let model = defaultModel('bat'), modelEntry, ranks = null;
let activeProfile, activeScenario;
const dialog = $('#dialog');
const content = $('#view');

async function request(path, init) {
  const response = await fetch(path, init);
  if (response.status === 401) {
    location.replace('/#solution');
    throw new Error('Your session expired. Sign in again.');
  }
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({}));
    throw new Error(error ?? 'FrontOfficeIQ could not load that request.');
  }
  return response.json();
}

function data(path) {
  if (!dataCache.has(path)) {
    const result = request('/baseball/' + path + '.json').catch(error => { dataCache.delete(path); throw error; });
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

function openDialog(title, body) {
  $('#dialog-title').textContent = title;
  $('#dialog-body').innerHTML = body;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function closeDialog() {
  activeProfile = null;
  profileRequest = null;
  dialog.close();
}
dialog.addEventListener('close', () => { activeProfile = null; profileRequest = null; });

const watchlist = () => entries.get('watchlist')?.payload.players ?? [];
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
  const recent = [...entries.values()].filter(e => e.kind === 'scenario').slice(0, 4);
  const watched = watchlist().slice(0, 6);
  const leaders = [...season.teams].filter(t => (t.w ?? 0) + (t.l ?? 0) > 0)
    .sort((a, b) => b.w / (b.w + b.l) - a.w / (a.w + a.l)).slice(0, 6);
  return heading('Workspace overview', 'Research players, compare organizations and plan roster decisions from a single workspace.',
    '<button data-view="clubs" type="button">Explore franchises</button><button data-view="players" type="button" class="primary">Research players</button>') +
    metrics([['Selected season', season.year], ['Clubs in season', n(season.teams.length)],
      ['Players in season', n(season.players.length)], ['Saved scenarios', n([...entries.values()].filter(e => e.kind === 'scenario').length)]]) +
    '<div class="grid">' +
    '<section class="panel"><h2>Saved scenarios</h2>' + (recent.length ?
      '<ul class="rows">' + recent.map(e => '<li><span>' + h(e.payload.name) + '<small>' + h(e.payload.team) +
        ' · ' + e.payload.season + '</small></span>' + button('open-entry', 'Open', e.id) + '</li>').join('') + '</ul>' :
      '<p class="empty">Start a club scenario to save lineup and payroll research here.</p>') +
    '<div class="actions">' + button('new-scenario', 'Start ' + team.name + ' scenario') + '</div></section>' +
    '<section class="panel"><h2>Watchlist</h2>' + (watched.length ?
      '<ul class="rows">' + watched.map(id => '<li><span>' + playerButton({ id, name: byName(id) }) + '</span></li>').join('') + '</ul>' :
      '<p class="empty">Watch players from the database or their career profiles.</p>') +
    '<button type="button" data-view="saved">Open saved work</button></section>' +
    '<section class="panel"><h2>' + season.year + ' · Winning percentage</h2><ul class="rows">' +
    leaders.map(club => '<li><span>' + button('open-club', club.name, club.id, 'text') + '</span><span class="numeric">' +
      n(club.w) + '–' + n(club.l) + ' · ' + (club.w / (club.w + club.l)).toFixed(3).replace(/^0/, '') + '</span></li>').join('') +
    '</ul></section></div>';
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
  return heading('Saved work', 'Your saved work is available when you sign in on another device.') +
    '<div class="grid">' + group('scenario', 'Scenarios') + group('comparison', 'Comparisons') + group('model', 'Valuation models') + '</div>' +
    '<section class="panel"><h2>Watchlist</h2>' + (watchlist().length ?
      '<ul class="rows">' + watchlist().map(id => '<li><span>' + playerButton({ id, name: byName(id) }) + '</span>' +
        button('watch-player', 'Remove', id) + '</li>').join('') + '</ul>' : '<p class="empty">No watched players yet.</p>') + '</section>';
}

function accountView() {
  const pref = entries.get('preferences')?.payload.theme ?? 'dark';
  return heading('Account', 'Manage preferences, download saved work or close your FrontOfficeIQ account.') +
    '<div class="grid"><section class="panel"><h2>Profile</h2><p>' + h(me.name || 'Signed-in user') + '</p><p class="muted">' + h(me.email) +
    '</p><div class="form-actions"><a class="button" href="/api/auth/signout?callbackUrl=%2F">Sign out</a>' +
    '<a class="button" href="/privacy.html">Privacy</a></div></section>' +
    '<section class="panel"><h2>Preferences</h2><label>Theme<select id="theme-select">' + option('dark', 'Dark', pref) +
    option('light', 'Light', pref) + '</select></label></section>' +
    '<section class="panel"><h2>Data controls</h2><div class="actions"><a class="button" href="/api/account/export">Export my data</a>' +
    button('delete-account-dialog', 'Delete account', '', 'danger') + '</div></section></div>';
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
      content.innerHTML = clubView(season, current, null);
      data('franchise/' + current.franchise).then(records => {
        if (view === 'club' && current === team && year === season.year) content.innerHTML = clubView(season, current, records);
      }).catch(() => {});
      break;
    }
    case 'scenario': { const s = currentScenario(); content.innerHTML = scenarioView(season, team, s.payload, s.entry); break; }
    case 'finance': { const s = currentScenario(); content.innerHTML = financeView(team, s.payload, s.entry); break; }
    case 'sources': content.innerHTML = resources(index); break;
    case 'account': content.innerHTML = accountView(); break;
  }
}

async function save(kind, payload, existing, id = existing?.id ?? crypto.randomUUID()) {
  const result = await request('/api/entries/' + id, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, payload, revision: existing?.revision ?? 0 }),
  });
  entries.set(id, result);
  return result;
}

async function toggleWatch(id) {
  const list = watchlist();
  const watched = list.includes(id);
  if (!watched && list.length >= 150) { toast('Your watchlist is full. Remove a player before adding another.'); return; }
  await save('watchlist', { players: watched ? list.filter(p => p !== id) : [...list, id] }, entries.get('watchlist'), 'watchlist');
  if (activeProfile && dialog.open) $('#dialog-body').innerHTML = playerProfile(activeProfile, season.year, !watched);
  if (view === 'players') updateDatabase();
  if (view === 'saved' || view === 'overview') render();
  toast(watched ? 'Removed from watchlist.' : 'Added to watchlist.');
}

async function openProfile(id) {
  const token = Symbol();
  profileRequest = token;
  openDialog(byName(id), '<p role="status">Loading career records…</p>');
  try {
    const career = (await data('career/' + id.slice(0, 2)))[id];
    if (!career) throw new Error('This player profile is unavailable.');
    if (profileRequest !== token || !dialog.open) return;
    activeProfile = career;
    $('#dialog-title').textContent = career.name;
    $('#dialog-body').innerHTML = playerProfile(career, season.year, watchlist().includes(id));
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
    '<label>Player or franchise<input id="global-query" type="search" placeholder="Search all covered seasons"></label><div id="global-results" aria-live="polite"></div>');
  $('#global-query').focus();
}

function renderSearch(text) {
  const q = fold(text);
  if (!q) { $('#global-results').innerHTML = ''; return; }
  const hits = index.players.filter(p => fold(p[1]).includes(q) || p[0].includes(q))
    .sort((a, b) => Number(!fold(a[1]).startsWith(q)) - Number(!fold(b[1]).startsWith(q)) || b[3] - a[3]).slice(0, 8);
  const teams = index.franchises.filter(t => fold(t.name).includes(q) || fold(t.id) === q).slice(0, 5);
  $('#global-results').innerHTML = hits.length || teams.length ?
    '<ul class="rows">' + [...teams.map(t => '<li><span>' + button('franchise-current', t.name, t.id, 'text') +
      '<small>Franchise</small></span></li>'),
    ...hits.map(([id, name, first, last]) => '<li><span>' + playerButton({ id, name }) +
      '<small>' + first + '–' + last + '</small></span></li>')].join('') + '</ul>' : '<p class="empty">No matching players or clubs.</p>';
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
  toast('Scenario saved to your account.');
}

function openDraft(initial) {
  const current = currentScenario();
  if (current.payload.drafts.length >= 12) { toast('This scenario has reached its transaction draft limit.'); return; }
  openDialog('Draft a transaction', draftForm(season, team, initial));
  updateDraftStatus($('#draft-form'));
}

const draftInputs = form => Object.fromEntries(new FormData(form));

function updateDraftStatus(form) {
  const result = transactionStatus(draftInputs(form));
  $('#draft-status').innerHTML = '<p class="notice"><strong>' + h(result.status) + '</strong> · ' + h(result.reason) + '</p>';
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
  if (add && next.contract.length < 20) next.contract.push({ salary: 0, war: 0 });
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
    openDialog(d.label || (d.player ? byName(d.player) : 'Transaction draft'), '<p><strong>' + h(result.status) +
      '</strong> · ' + h(result.reason) + '</p><p>' + h(d.note) + '</p>');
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
    const report = { season: season.year, source: 'SABR Lahman 2025', license: index.license, model: next,
      rankings: scorePlayers(season.players, next).map(r => ({ id: r.player.id, name: r.player.name, score: r.score })) };
    download('frontofficeiq-valuation-' + season.year + '.json', JSON.stringify(report, null, 2), 'application/json');
  },
  'open-entry': openEntry,
  'delete-entry': id => {
    const e = entries.get(id);
    openDialog('Delete saved ' + e.kind, '<p>' + h(e.payload.name) + ' will be removed from your saved work.</p><div class="form-actions">' +
      button('confirm-delete-entry', 'Delete saved entry', id, 'danger') + '</div>');
  },
  'confirm-delete-entry': async id => {
    const entry = entries.get(id);
    await request('/api/entries/' + id, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revision: entry.revision }) });
    entries.delete(id);
    for (const draft of working.values()) if (draft.entry?.id === id) draft.entry = null;
    if (compareEntry?.id === id) compareEntry = null;
    if (modelEntry?.id === id) modelEntry = null;
    closeDialog();
    render();
    toast('Saved entry deleted.');
  },
  'delete-account-dialog': () => openDialog('Delete your account', '<form id="delete-account"><p>Your FrontOfficeIQ account, active sessions and saved work will be deleted. Type DELETE to confirm.</p>' +
    '<label>Confirmation<input name="confirmation" required pattern="DELETE"></label><div class="form-actions"><button class="danger">Permanently delete account</button></div></form>'),
};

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
  if (target.id === 'compare-search') $('#compare-hits').innerHTML = comparisonHits(season, target.value, compare);
  if (target.form?.id === 'player-filters' && target.name === 'query') updatePlayerFilters(target.form);
  if (target.id === 'scenario-name') currentScenario().payload.name = target.value;
  if (target.form?.id === 'model-form' && $('#rank-status')) $('#rank-status').textContent = 'Run the model to refresh the rankings.';
  if (target.form?.id === 'draft-form') updateDraftStatus(target.form);
});

document.addEventListener('change', async event => {
  const t = event.target;
  try {
    if (t.id === 'season-select') {
      try { await selectSeason(Number(t.value)); } catch (error) { t.value = season.year; throw error; }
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
      $('#finance-report').innerHTML = financeReport(payload.finance, team);
    }
    if (t.id === 'theme-select') {
      await save('preferences', { theme: t.value }, entries.get('preferences'), 'preferences');
      settingAction(t.value);
      toast('Theme saved.');
    }
  } catch (error) { toast(error.message); }
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (!['player-filters', 'draft-form', 'model-form', 'finance-form', 'compare-save', 'delete-account'].includes(form.id)) return;
  event.preventDefault();
  const submit = event.submitter;
  if (submit) submit.disabled = true;
  try {
    if (form.id === 'player-filters') updatePlayerFilters(form);
    if (form.id === 'draft-form') {
      const draft = draftInputs(form);
      if (!draft.player && !draft.label.trim()) { toast('Choose a player or enter a target label.'); return; }
      currentScenario().payload.drafts.push(draft);
      closeDialog();
      render();
      toast('Transaction draft added. Save the scenario to keep it in your account.');
    }
    if (form.id === 'model-form') {
      const next = readModel();
      if (next) { model = next; ranks = scorePlayers(season.players, model); render(); }
    }
    if (form.id === 'finance-form') {
      const { payload } = currentScenario();
      const next = readFinance(form, payload.finance);
      if (next) { payload.finance = next; $('#finance-report').innerHTML = financeReport(next, team); }
    }
    if (form.id === 'compare-save') {
      const name = new FormData(form).get('name').trim();
      if (!name) { toast('Enter a comparison name.'); return; }
      compareEntry = await save('comparison',
        { name, season: season.year, role: compareRole, players: compare, columns: comparisonColumns[compareRole] }, compareEntry);
      closeDialog();
      toast('Comparison saved.');
    }
    if (form.id === 'delete-account') {
      await request('/api/account', { method: 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: new FormData(form).get('confirmation') }) });
      location.replace('/');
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
    [me, index] = await Promise.all([request('/api/me'), data('index'), request('/api/entries').then(work => {
      entries = new Map(work.map(entry => [entry.id, entry]));
    })]);
    settingAction(entries.get('preferences')?.payload.theme);
    $('#sidebar-release').textContent = index.release;
    $('#season-select').innerHTML = [...index.seasons].reverse().map(year => option(year, year, index.seasons.at(-1))).join('');
    await selectSeason(index.seasons.at(-1), 'SFN');
    const initial = location.hash.slice(1);
    open(views.has(initial) ? initial : 'overview', false);
  } catch (error) {
    content.innerHTML = '<p role="alert">' + h(error.message) + '</p><div class="form-actions"><a class="button" href="/">Return home</a></div>';
  }
}
start();
