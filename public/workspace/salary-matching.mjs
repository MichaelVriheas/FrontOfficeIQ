// Match a published player name plus opening-day club against recorded season identities.
// Exact normalized names only; ambiguous names, unmatched club and duplicate values are rejected.
export function normalizedName(name){
 return String(name??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
}
const aliases={
 ath:'Athletics',oak:'Athletics',as:'Athletics',bal:'Orioles',bos:'Red Sox',chw:'White Sox',cws:'White Sox',wsox:'White Sox',cle:'Guardians',det:'Tigers',hou:'Astros',kc:'Royals',kcr:'Royals',laa:'Angels',ana:'Angels',min:'Twins',nyy:'Yankees',sea:'Mariners',tb:'Rays',tbr:'Rays',tam:'Rays',tex:'Rangers',tor:'Blue Jays',ari:'Diamondbacks',az:'Diamondbacks',atl:'Braves',chc:'Cubs',cin:'Reds',col:'Rockies',lad:'Dodgers',mia:'Marlins',fla:'Marlins',mil:'Brewers',nym:'Mets',phi:'Phillies',pit:'Pirates',sd:'Padres',sdp:'Padres',sf:'Giants',sfg:'Giants',stl:'Cardinals',was:'Nationals',wsh:'Nationals'
};
function clubKey(value){const s=normalizedName(value);return normalizedName(aliases[s]??(s==='indians'?'Guardians':value));}
export function findClub(teams,tag){
 const k=clubKey(tag);
 const matches=teams.filter(t=>{
   const n=normalizedName(t.name).replace(/indians$/,'guardians');
   return normalizedName(t.id)===k||n===k||n.endsWith(k);
 });
 return k&&matches.length===1?matches[0].id:null;
}
export function matchObservations(season,rows,kind,source){
 const byName=new Map(), rejected=[], records=[], seen=new Set();
 for(const p of season.players){const n=normalizedName(p.name);if(!byName.has(n))byName.set(n,[]);byName.get(n).push(p);}
 for(const row of rows){
  const club=findClub(season.teams,row.club), amount=row.amount;
  const candidates=byName.get(normalizedName(row.name))??[];
  // Club association can disambiguate two players with the same name. No name-only match.
  const eligible=candidates.filter(p=>club&&Object.hasOwn(p.clubs??{},club));
  if(eligible.length!==1||!Number.isSafeInteger(amount)||amount<0||amount>2e9){rejected.push({name:row.name,club:row.club,reason:eligible.length===1?'invalid amount':'identity or club not uniquely matched'});continue;}
  const r={player_id:eligible[0].id,club,year:season.year,kind,amount,source:row.source??source};
  const k=[r.player_id,r.club,r.year,r.kind].join('/');
  if(seen.has(k)){rejected.push({name:row.name,club:row.club,reason:'duplicate observation'});continue;}
  seen.add(k);records.push(r);
 }
 return {records,rejected};
}
export function parseEducationalCSV(text,expected){
 // Export uses simple, single-line CSV rows. Reject malformed quoting and unexpected schema.
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(s=>s.trim());
 const split=line=>{
  const out=[];let f='',q=false,closed=false;
  for(let i=0;i<line.length;i++){const c=line[i];if(q){if(c==='"'){if(line[i+1]==='"'){f+='"';i++;}else{q=false;closed=true;}}else f+=c;}else if(c===','){out.push(f.trim());f='';closed=false;}else if(c==='"'&&!f&&!closed){q=true;}else{if(closed||c==='"')throw Error('Malformed CSV');f+=c;}}
  if(q)throw Error('Unclosed CSV field');out.push(f.trim());return out;
 };
 const head=split(lines.shift()??'').map(v=>v.toLowerCase());
 const at=['name','team','salary'].map(k=>head.indexOf(k));
 if(at.some(i=>i<0)||lines.length!==expected)throw Error('Unexpected educational CSV schema or observation count');
 return lines.map(l=>{const f=split(l);if(f.length!==head.length||!f[at[0]]||!f[at[1]]||!/^\d+(\.\d+)?$/.test(f[at[2]]))throw Error('Malformed educational observation');
 const amount=Math.round(Number(f[at[2]])*1e6);
 if(!Number.isSafeInteger(amount)||amount<0||amount>2e9)throw Error('Invalid salary');return {name:f[at[0]],club:f[at[1]],amount};});
}

export function matchContractSummaries(season,rows){
 const contracts=[],rejected=[],seen=new Set();
 for(const r of rows){
  // An offseason signing may be with a club the player has not appeared for yet.
  // Match only a unique exact normalized 2026 identity, and separately verify signing-club code.
  const players=season.players.filter(p=>normalizedName(p.name)===normalizedName(r.name));
  const club=findClub(season.teams,r.club);
  if(players.length!==1||!club||seen.has(players[0].id)||!Number.isSafeInteger(r.start)||!Number.isSafeInteger(r.end)||r.end<r.start||!Number.isSafeInteger(r.total)||r.total<=0){rejected.push(r.name);continue;}
  seen.add(players[0].id);contracts.push([players[0].id,r.name,club,r.start,r.end,r.total,r.note,r.source]);
 }
 return {contracts,rejected};
}
