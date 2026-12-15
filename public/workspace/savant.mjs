import { h } from './ui.mjs';
let reverseIds = new Map();
export function setSavantIds(ids) {
  const candidates = new Map(), conflicts = new Set();
  for (const [mlbam,id] of Object.entries(ids ?? {})) {
    if (!/^[1-9][0-9]{0,9}$/.test(mlbam) || typeof id !== 'string' || !/^[a-z0-9]{3,16}$/.test(id)) continue;
    if (candidates.has(id)) conflicts.add(id);
    candidates.set(id,mlbam);
  }
  for(const id of conflicts) candidates.delete(id);
  reverseIds=candidates;
}
export function savantProfileUrl(career) {
  if (!career?.seasons?.some(s=>s.year>=2015)) return null;
  const id=reverseIds.get(career.id);
  return id ? 'https://baseballsavant.mlb.com/savant-player/'+id : null;
}
export function savantProfileLink(career) {
  const url=savantProfileUrl(career);
  if(url) return '<a class="button" href="'+h(url)+'" target="_blank" rel="noopener noreferrer">View Statcast profile ↗</a>';
  if(!career?.seasons?.some(s=>s.year>=2015)) return '';
  const search='https://www.google.com/search?q='+encodeURIComponent('site:baseballsavant.mlb.com/savant-player/ '+career.name);
  return '<a class="button" href="'+h(search)+'" target="_blank" rel="noopener noreferrer">Find Statcast profile ↗</a>';
}
