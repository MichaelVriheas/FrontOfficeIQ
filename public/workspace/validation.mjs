import { BAT_METRICS, LINEUP_POSITIONS, MODEL_METRICS, PITCH_METRICS } from './analysis.mjs';

const string = (v, max, min = 0) => typeof v === 'string' && v.length >= min && v.length <= max;
const integer = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;
const number = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const optional = (v, check, min, max) => v === null || check(v, min, max);
const matches = (v, pattern) => typeof v === 'string' && pattern.test(v);
const record = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const player = v => matches(v, /^[a-z0-9]{3,16}$/);
const team = v => matches(v, /^[A-Z0-9]{2,4}$/);
const season = v => integer(v, 1871, 2100);
const name = v => string(v, 80, 1) && v.trim().length > 0;
export const validId = v => matches(v, /^(watchlist|preferences|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/);
export const TRADE_SIDE_LIMIT = 12;

function players(v, max) {
  return Array.isArray(v) && v.length <= max && v.every(player) && new Set(v).size === v.length;
}

function weights(v, role) {
  return record(v) && Object.keys(v).length <= Object.keys(MODEL_METRICS[role] ?? {}).length && Object.entries(v).every(
    ([key, weight]) => Object.hasOwn(MODEL_METRICS[role], key) && integer(weight, 0, 100)
  ) && Object.values(v).some(weight => weight > 0);
}

function lineup(rows) {
  return Array.isArray(rows) && rows.length === 9 && rows.every(row => record(row) &&
    (row.id === '' || player(row.id)) && (row.position === '' || LINEUP_POSITIONS.includes(row.position)));
}

function draft(value) {
  return record(value) && (value.player === '' || player(value.player)) &&
    string(value.label, 80) && string(value.note, 1500) && (value.from === '' || team(value.from)) &&
    (value.to === '' || team(value.to)) &&
    ['tradeOut', 'tradeIn'].every(key => value[key] === undefined || (value.kind === 'trade' && players(value[key], TRADE_SIDE_LIMIT))) &&
    ['trade', 'signing', 'release', 'assignment', 'extension', 'arbitration'].includes(value.kind);
}

function scenario(value) {
  return season(value.season) && team(value.team) && lineup(value.lineup) &&
    (value.pitcher === '' || player(value.pitcher)) && Array.isArray(value.drafts) && value.drafts.length <= 12 &&
    value.drafts.every(draft) && record(value.finance) &&
    [value.finance.budget, value.finance.base, value.finance.taxPayroll].every(v => v === null || integer(v, 0, 2e9)) &&
    optional(value.finance.taxYear, integer, 2022, 2026) && optional(value.finance.repeat, integer, 1, 3) &&
    optional(value.finance.dollarsPerWar, number, 0, 100e6) && optional(value.finance.discount, number, 0, 1) &&
    Array.isArray(value.finance.contract) && value.finance.contract.length <= 20 &&
    value.finance.contract.every(row => record(row) && optional(row.salary, integer, 0, 2e9) && optional(row.war, number, -30, 30));
}

export function validEntry(id, value) {
  if (!validId(id) || !record(value) || !record(value.payload) || !integer(value.revision, 0, 2e9)) return false;
  const p = value.payload;
  if (id === 'watchlist') return value.kind === 'watchlist' && players(p.players, 150);
  if (id === 'preferences') return value.kind === 'preferences' && ['light', 'dark'].includes(p.theme) &&
    (p.watchlist === undefined || (validId(p.watchlist) && p.watchlist !== 'preferences'));
  if (!name(p.name)) return false;
  switch (value.kind) {
    case 'watchlist': return players(p.players, 150);
    case 'comparison': return season(p.season) && players(p.players, 4) && p.players.length >= 2 && ['bat', 'pitch'].includes(p.role) &&
      Array.isArray(p.columns) && new Set(p.columns).size === p.columns.length &&
      p.columns.every(key => (p.role === 'bat' ? BAT_METRICS : PITCH_METRICS).some(metric => metric[0] === key));
    case 'model': return ['bat', 'pitch'].includes(p.role) && integer(p.minimum, 0, 4000) &&
      (p.position === '' || [...LINEUP_POSITIONS, 'P'].includes(p.position)) && weights(p.weights, p.role);
    case 'scenario': return scenario(p);
    default: return false;
  }
}
