import {h,stat,table,button,option} from './ui.mjs';
// Only supported leaderboard fields. Percentage CSV values are percentage points, converted to fractions.
// [key,label,unit,min,max,aliases,better] ; 0 = descriptive only.
const common=[
 ['sc_xba','xBA','slash',0,1,['xba','est_ba'],-1],
 ['sc_xslg','xSLG','slash',0,4,['xslg','est_slg'],-1],
 ['sc_xwoba','xwOBA','slash',0,2,['xwoba','est_woba'],-1],
 ['sc_ev','Avg exit velocity','rate',0,130,['exit_velocity_avg','avg_hit_speed'],-1],
 ['sc_maxev','Max exit velocity','rate',0,140,['exit_velocity_max','max_hit_speed'],-1],
 ['sc_la','Avg launch angle','rate',-90,90,['launch_angle_avg','avg_angle'],0],
 ['sc_barrel','Barrel%','pct',0,100,['barrel_batted_rate','brl_percent'],-1],
 ['sc_hardhit','Hard-hit%','pct',0,100,['hard_hit_percent','hard_hit_rate'],-1],
 ['sc_sweet','Sweet-spot%','pct',0,100,['sweet_spot_percent','anglesweetspotpercent'],-1],
 ['sc_chase','Chase%','pct',0,100,['oz_swing_percent'],1],
 ['sc_whiff','Whiff%','pct',0,100,['whiff_percent'],1],
 ['sc_zone','Zone%','pct',0,100,['in_zone_percent'],0],
 ['sc_zonecontact','Zone contact%','pct',0,100,['iz_contact_percent'],-1],
 ['sc_swing','Swing%','pct',0,100,['swing_percent'],0],
 ['sc_ground','Ground-ball%','pct',0,100,['groundballs_percent'],0],
 ['sc_fly','Fly-ball%','pct',0,100,['flyballs_percent'],0],
];
const extraBat=[
 ['sc_batspeed','Bat speed (mph)','rate',0,110,['avg_swing_speed'],1],
 ['sc_swinglength','Swing length (ft)','rate',0,20,['avg_swing_length'],0],
 ['sc_fast','Fast-swing%','pct',0,100,['fast_swing_rate'],1],
 ['sc_square','Squared-up contact%','pct',0,100,['squared_up_contact'],1],
 ['sc_sprint','Sprint speed (ft/s)','rate',0,40,['sprint_speed'],1],
 ['sc_oaa','Outs above average','count',-200,200,['n_outs_above_average','outs_above_average','oaa'],1],
 ['sc_arm','Arm strength (mph)','rate',0,120,['arm_strength'],0],
];
const extraPitch=[['sc_xera','xERA','rate',0,100,['xera','est_era'],-1],['sc_velocity','Pitch velocity (mph)','rate',0,110,['velocity'],0]];
export const SC_FIELDS={bat:[...common.map(f=>[...f.slice(0,6),f[6]===0?0:-f[6]]),...extraBat],pitch:[...common,...extraPitch]};
export const SC_METRICS=Object.fromEntries(Object.entries(SC_FIELDS).map(([role,fields])=>[role,fields.map(([key,label,unit])=>[key,'Statcast '+label,unit])]));
export const SC_MODEL=Object.fromEntries(Object.entries(SC_FIELDS).map(([role,fields])=>[role,Object.fromEntries(fields.filter(f=>f[6]!==0).map(f=>[f[0],'Statcast '+f[1]]))]));
export const scDirection=(role,key)=>SC_FIELDS[role]?.find(f=>f[0]===key)?.[6]??0;
const ARSENAL=[
 ['usage','Usage','pct',0,100,['pitch_usage','pitch_per']],
 ['velocity','Velocity (mph)','rate',0,110,['avg_speed']],
 ['spin','Spin (rpm)','rate',0,5000,['avg_spin','spin_rate']],
 ['ivb','Induced vertical break (in)','rate',-50,50,['pitcher_break_z_induced']],
 ['horizontal','Horizontal break (in)','rate',-50,50,['pitcher_break_x']],
 ['runvalue','Run value','rate',-500,500,['run_value']],
 ['whiff','Whiff%','pct',0,100,['whiff_percent']],
 ['xwoba','xwOBA allowed','slash',0,2,['est_woba','xwoba']],
 ['pitches','Pitches','count',0,10000,['pitches','pitches_thrown']],
];
const KEY='frontofficeiq.statcast.v1', LIMIT=3000000;
const LINKS={bat:'https://baseballsavant.mlb.com/leaderboard/custom?type=batter',pitch:'https://baseballsavant.mlb.com/leaderboard/custom?type=pitcher',arsenal:'https://baseballsavant.mlb.com/leaderboard/pitch-arsenal-stats?type=pitcher',movement:'https://baseballsavant.mlb.com/leaderboard/pitch-movement',sprint:'https://baseballsavant.mlb.com/leaderboard/sprint_speed',oaa:'https://baseballsavant.mlb.com/leaderboard/outs_above_average'};
let mapping={}, local=[], published=[];
let mergedIndex=new Map(), reverseIds=new Map(), percentileCache=new Map();
function rebuild(){mergedIndex=new Map();percentileCache.clear();for(const r of [...published,...local])if(r.role!=='arsenal'){const k=recordKey(r);mergedIndex.set(k,{...mergedIndex.get(k),...r.values});}}
export function setSavantIds(ids){mapping=ids&&typeof ids==='object'?ids:{};reverseIds=new Map(Object.entries(mapping).map(([k,v])=>[v,k]));}
export function csvRows(text){
 if(typeof text!=='string'||text.length>2000000)throw Error('Select a CSV under 2 MB.');
 const out=[];let row=[],field='',quoted=false,closed=false;
 const push=()=>{row.push(field.trim());field='';closed=false;};
 const end=()=>{push();if(row.some(Boolean))out.push(row);row=[];};
 const input=text.replace(/^\uFEFF/,'');
 for(let i=0;i<input.length;i++){
  const c=input[i];
  if(quoted){if(c==='"'){if(input[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;}
  else if(c===',')push();
  else if(c==='\r'||c==='\n'){if(c==='\r'&&input[i+1]==='\n')i++;end();}
  else if(c==='"'&&!field&&!closed)quoted=true;
  else if(closed)throw Error('Malformed CSV quoting.');
  else if(c==='"')throw Error('Malformed CSV quoting.');
  else field+=c;
 }
 if(quoted)throw Error('Unclosed CSV quote.');
 end();return out;
}
function value(raw,min,max,unit){
 if(raw===''||raw==null||['null','na','n/a','--','—'].includes(raw.toLowerCase()))return null;
 if(!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw))throw Error('Non-numeric metric value: '+raw);
 const n=Number(raw);if(!Number.isFinite(n)||n<min||n>max)throw Error('Metric outside expected range: '+raw);
 return unit==='pct'?n/100:n;
}
const recordKey=r=>[r.id,r.year,r.role,r.pitch??''].join('/');
function validateRecord(r){
 if(!r||!['bat','pitch','arsenal'].includes(r.role)||!Number.isInteger(r.year)||r.year<2015||r.year>2100||!(/^[a-z0-9]{3,16}$/.test(r.id))||!(/^\d{1,10}$/.test(r.mlbam))||mapping[r.mlbam]!==r.id||!r.values||typeof r.values!=='object'||Array.isArray(r.values))throw Error('Invalid or unmatched Statcast record.');
 if(r.role==='arsenal'&&!/^[A-Z0-9]{1,5}$/.test(r.pitch??''))throw Error('Invalid pitch type.');
 const fields=r.role==='arsenal'?ARSENAL:SC_FIELDS[r.role];
 const values={};
 for(const [k,v] of Object.entries(r.values)){
  const f=fields.find(f=>f[0]===k);if(!f||!Number.isFinite(v)||v<(f[2]==='pct'?f[3]/100:f[3])||v>(f[2]==='pct'?f[4]/100:f[4]))throw Error('Invalid Statcast metric.');
  values[k]=v;
 }
 if(!Object.keys(values).length)throw Error('No supported Statcast metrics.');
 return {id:r.id,mlbam:r.mlbam,year:r.year,role:r.role,...(r.role==='arsenal'?{pitch:r.pitch}:{}),values};
}
export function parseSavantCSV(text,year,role,season,ids=mapping){
 if(!Number.isInteger(year)||year<2015||year!==season.year||!['bat','pitch','arsenal'].includes(role))throw Error('Choose a supported season and export type.');
 const rows=csvRows(text),head=rows.shift()?.map(s=>s.toLowerCase())??[];
 if(new Set(head).size!==head.length||rows.length>15000||!rows.length)throw Error('Invalid CSV header or row count.');
 const idAt=['player_id','pitcher_id','playerid'].map(k=>head.indexOf(k)).find(i=>i>=0);
 const yearAt=head.indexOf('year'),pitchAt=head.indexOf('pitch_type');
 if(idAt===undefined||role==='arsenal'&&pitchAt<0)throw Error('CSV needs MLB player_id (or pitcher_id) and pitch_type for arsenal files.');
 if(role!=='arsenal'&&pitchAt>=0)throw Error('Select the pitch arsenal/movement import type for pitch-level files.');
 const fields=role==='arsenal'?ARSENAL:SC_FIELDS[role];
 const cols=fields.map(f=>[f,f[5].map(k=>head.indexOf(k)).find(i=>i>=0)]).filter(([,i])=>i!==undefined);
 if(!cols.length)throw Error('No recognized Statcast metric columns. Use the supported leaderboards.');
 const players=new Map(season.players.map(p=>[p.id,p]));
 const records=[],seen=new Set(),skipped=[];
 for(let i=0;i<rows.length;i++){
  const row=rows[i];if(row.length!==head.length)throw Error('Row '+(i+2)+': inconsistent columns.');
  if(yearAt>=0&&Number(row[yearAt])!==year)throw Error('Row '+(i+2)+': CSV season differs from selected season.');
  const mlbam=row[idAt];if(!/^\d{1,10}$/.test(mlbam))throw Error('Invalid MLB player ID on row '+(i+2));
  const id=Object.hasOwn(ids,mlbam)?ids[mlbam]:null,p=players.get(id);
  if(!p||(role==='pitch'||role==='arsenal')&&!p.pitch||role==='bat'&&!p.bat){skipped.push(mlbam);continue;}
  const pitch=role==='arsenal'?row[pitchAt].toUpperCase():undefined;
  if(role==='arsenal'&&!/^[A-Z0-9]{1,5}$/.test(pitch))throw Error('Invalid pitch type on row '+(i+2));
  const r={id,mlbam,year,role,...(pitch?{pitch}:{}),values:{}};
  const key=recordKey(r);if(seen.has(key))throw Error('Duplicate player/pitch in CSV. Export all teams and combined positions, not splits.');seen.add(key);
  for(const [f,col] of cols){const v=value(row[col],f[3],f[4],f[2]);if(v!==null)r.values[f[0]]=v;}
  if(Object.keys(r.values).length)records.push(r);else skipped.push(mlbam);
 }
 if(!records.length)throw Error('No matched records with supported values. Verify year, export type and ID crosswalk.');
 return {records,skipped:skipped.length,total:rows.length};
}
function validated(rows){
 if(!Array.isArray(rows)||rows.length>30000)throw Error('Invalid Statcast snapshot.');
 const seen=new Set();return rows.map(r=>{const v=validateRecord(r),k=recordKey(v);if(seen.has(k))throw Error('Duplicate Statcast record.');seen.add(k);return v;});
}
export function loadSavant(){
 local=[];const raw=localStorage.getItem(KEY);if(raw){if(raw.length>LIMIT)throw Error('Statcast storage limit exceeded.');local=validated(JSON.parse(raw));}rebuild();
}
export function installPublishedSavant(rows){published=validated(rows);rebuild();}
export function mergeSavant(before,incoming){
 const m=new Map(validated(before).map(r=>[recordKey(r),r]));
 for(const r of validated(incoming)){const k=recordKey(r),old=m.get(k);m.set(k,{...r,values:{...old?.values,...r.values}});}
 return [...m.values()];
}
export function saveSavant(incoming){
 const merged=mergeSavant(local,incoming),s=JSON.stringify(merged);
 if(s.length>LIMIT)throw Error('Statcast local storage limit reached. Export and remove older records.');
 localStorage.setItem(KEY,s);local=merged;rebuild();return local.length;
}
export function clearSavant(){localStorage.removeItem(KEY);local=[];rebuild();}
export function exportSavant(){return JSON.stringify({version:1,records:local},null,2);}
export function importSavantBackup(raw){if(raw.length>LIMIT*2)throw Error('Backup too large.');const b=JSON.parse(raw);if(b.version!==1)throw Error('Unsupported backup.');return validated(b.records);}
function observations(id,year,role){
 const p=published.filter(r=>r.id===id&&r.year===year&&r.role===role);
 const l=local.filter(r=>r.id===id&&r.year===year&&r.role===role);
 return {p,l};
}
function enrichPlayer(p,year,id=p.id){
 const values=Object.fromEntries(['bat','pitch'].filter(role=>p[role]&&mergedIndex.has([id,year,role,''].join('/'))).map(role=>[role,{...p[role],...mergedIndex.get([id,year,role,''].join('/'))}]));
 return Object.keys(values).length?{...p,...values}:p;
}
export function enrichSavantSeason(s){return {...s,players:s.players.map(p=>enrichPlayer(p,s.year))};}
export function enrichSavantCareer(c){return c?{...c,seasons:c.seasons.map(s=>enrichPlayer(s,s.year,c.id))}:c;}
// A descriptive percentile among imported observations of the same source, year and role,
// not an official MLB percentile or a playing-time-qualified population.
export function cohortPercentile(id,year,role,key,origin){
 const direction=scDirection(role,key);if(!direction)return null;
 const source=origin==='local'?local:published,k=[origin,year,role,key].join('/');
 if(!percentileCache.has(k)){
  const rows=source.filter(r=>r.year===year&&r.role===role&&Number.isFinite(r.values[key])).map(r=>[r.id,r.values[key]]).sort((a,b)=>direction*(a[1]-b[1]));
  const ranks=new Map();
  if(rows.length>=2)for(let i=0;i<rows.length;){let j=i+1;while(j<rows.length&&rows[j][1]===rows[i][1])j++;const value=Math.round(100*(i+j-1)/(2*(rows.length-1)));for(let z=i;z<j;z++)ranks.set(rows[z][0],{value,count:rows.length});i=j;}
  percentileCache.set(k,ranks);
 }
 return percentileCache.get(k).get(id)??null;
}
export function savantPanel(c,active){
 if(active.year<2015)return '<section class="panel"><h3>Statcast analytics</h3><p class="muted">League-wide Statcast coverage begins in 2015.</p></section>';
 const id=reverseIds.get(c.id);
 const link=id?'https://baseballsavant.mlb.com/savant-player/'+id:LINKS.bat;
 const sections=['bat','pitch'].filter(role=>active[role]&&(role==='pitch'||active.bat.pa>0||active.bat.ab>0)).map(role=>{
  const {p,l}=observations(c.id,active.year,role);
  const pv=p[0]?.values??{},lv=l[0]?.values??{},rows=SC_FIELDS[role].map(([k,label,unit])=>{const origin=Number.isFinite(lv[k])?'local':'published',rank=cohortPercentile(c.id,active.year,role,k,origin);return [h(label),stat(pv[k],unit),stat(lv[k],unit),rank?'<meter min="0" max="100" value="'+rank.value+'" aria-label="Imported cohort percentile '+rank.value+'"></meter> '+rank.value+' ('+rank.count+' players)':'—'];});
  return p.length||l.length?'<h4>'+h(role==='bat'?'Hitting, running and fielding':'Pitching and contact allowed')+'</h4>'+table('Statcast metrics',['Metric','Published','Local CSV','Imported cohort percentile'],rows):'';
 }).join('');
 const {p,l}=observations(c.id,active.year,'arsenal');
 const arsenal=[...p.map(r=>({...r,origin:'Published'})),...l.map(r=>({...r,origin:'Local CSV'}))].sort((a,b)=>(b.values.usage??0)-(a.values.usage??0));
 return '<section class="panel"><h3>Statcast analytics · '+active.year+'</h3><p class="muted">Baseball Savant; local CSV data is user-supplied, not independently verified. Combined season observations only. Percentiles rank available observations within the corresponding imported dataset and may mix qualification thresholds; they are not official MLB percentiles. Missing values are not zero.</p>'+ (sections||'<p>No Statcast leaderboard records imported for this player and season. Use Settings → Statcast CSV import.</p>')+
 (arsenal.length?'<h4>Pitch arsenal and movement</h4>'+table('Pitch arsenal',['Pitch','Origin',...ARSENAL.map(f=>f[1])],arsenal.map(r=>[h(r.pitch),h(r.origin),...ARSENAL.map(f=>[stat(r.values[f[0]],f[2]),'numeric'])])):'')+
 '<p><a href="'+h(link)+'" target="_blank" rel="noopener noreferrer">Open Baseball Savant'+(id?' player profile':'')+'</a></p></section>';
}
export function savantSettings(year,years){
 return '<section class="panel"><h2>Statcast CSV import</h2><p>'+Object.keys(mapping).length+' mapped MLB player IDs · '+local.length+' local records · '+published.length+' published records.</p><p class="muted">Download a full-season, all-team, combined-position leaderboard manually from Baseball Savant. Choose the correct year and role; imported data stays in this browser. New imports replace matching metric values only. No automated Savant requests.</p>'+
 '<p><a href="'+LINKS.bat+'">Hitter leaderboard</a> · <a href="'+LINKS.pitch+'">Pitcher leaderboard</a> · <a href="'+LINKS.sprint+'">Sprint speed</a> · <a href="'+LINKS.oaa+'">OAA</a> · <a href="'+LINKS.arsenal+'">Pitch arsenal</a> · <a href="'+LINKS.movement+'">Pitch movement</a></p>'+
 '<label>Season<select id="sc-year">'+years.filter(y=>y>=2015).slice().reverse().map(y=>option(y,y,year)).join('')+'</select></label>'+
 '<label>Export type<select id="sc-role">'+option('bat','Hitting / running / combined fielding','bat')+option('pitch','Pitching / contact allowed','bat')+option('arsenal','Pitch arsenal / movement','bat')+'</select></label>'+
 '<label>CSV file<input id="sc-file" type="file" accept=".csv,text/csv"></label><label><input type="checkbox" id="sc-confirm"> I selected the correct season, regular season, all teams and combined positions (not splits).</label>'+
 '<div class="actions">'+button('sc-import','Validate and import CSV')+button('sc-export','Export Statcast backup')+button('sc-restore','Restore Statcast backup')+button('sc-clear','Clear local Statcast','','danger')+'</div><label>Backup JSON<input id="sc-backup" type="file" accept=".json,application/json"></label><p class="muted">For the custom leaderboard choose expected statistics, contact quality, plate discipline, bat tracking and running/fielding fields as available. For pitch arsenal and movement select Pitch arsenal / movement. Select Statcast columns in the player database and comparison tool. Local values take precedence in those tools. Multi-season Statcast values remain unavailable rather than averaging incompatible samples. Separate backup from workspace JSON.</p></section>';
}
