import test from 'node:test';
import assert from 'node:assert/strict';
import {setSavantIds,parseSavantCSV,saveSavant,clearSavant,enrichSavantSeason,savantPanel,SC_METRICS,mergeSavant,installPublishedSavant,cohortPercentile} from '../public/workspace/savant.mjs';
import {scorePlayers} from '../public/workspace/analysis.mjs';
const ids={'123':'test001','456':'test002'};
const season={year:2026,players:[{id:'test001',name:'Test',positions:['CF','P'],bat:{pa:500},pitch:{ipouts:300}},{id:'test002',name:'Other',positions:['CF','P'],bat:{pa:500},pitch:{ipouts:300}}]};
test('CSV parsing and identity, season and percentage validation',()=>{
 setSavantIds(ids);
 const r=parseSavantCSV('"last_name, first_name",player_id,year,xwoba,hard_hit_percent\n"Test, A",123,2026,.400,45\n"Unknown, A",999,2026,.300,40',2026,'bat',season);
 assert.equal(r.records.length,1);assert.equal(r.skipped,1);assert.equal(r.records[0].values.sc_hardhit,.45);
 assert.throws(()=>parseSavantCSV('player_id,year,xwoba\n123,2025,.4',2026,'bat',season));
 assert.throws(()=>parseSavantCSV('player_id,xwoba\n123,.4\n123,.5',2026,'bat',season));
 assert.throws(()=>parseSavantCSV('player_id,hard_hit_percent\n123,101',2026,'bat',season));
});
test('local storage overlay, published source separation and pitch arsenal',()=>{
 const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 setSavantIds(ids);
 const pub=parseSavantCSV('player_id,xwoba\n123,.35',2026,'bat',season).records;
 installPublishedSavant(pub);
 const rows=parseSavantCSV('player_id,xwoba,hard_hit_percent\n123,.4,45',2026,'bat',season).records;
 saveSavant(rows);
 saveSavant(parseSavantCSV('pitcher_id,pitch_type,avg_speed,pitch_per\n123,FF,96.5,42',2026,'arsenal',season).records);
 const s=enrichSavantSeason(season);
 assert.equal(s.players[0].bat.sc_xwoba,.4);assert.equal(season.players[0].bat.sc_xwoba,undefined);
 const html=savantPanel({id:'test001'},{...s.players[0],year:2026});
 assert.match(html,/\.350/);assert.match(html,/\.400/);assert.match(html,/96\.50/);
 clearSavant();assert.equal(enrichSavantSeason(season).players[0].bat.sc_xwoba,.35);
 installPublishedSavant([]);
});
test('metric direction distinguishes hitters and pitchers',()=>{
 const p=season.players.map((x,i)=>({...x,bat:{pa:500,sc_xwoba:i?.30:.40},pitch:{ipouts:300,sc_xwoba:i?.30:.40}}));
 const model={minimum:0,position:'',weights:{sc_xwoba:100}};
 assert.equal(scorePlayers(p,{...model,role:'bat'})[0].player.id,'test001');
 assert.equal(scorePlayers(p,{...model,role:'pitch'})[0].player.id,'test002');
});

test('cohort percentile uses source, role and direction',()=>{
 setSavantIds(ids);
 installPublishedSavant(parseSavantCSV('player_id,xwoba\n123,.4\n456,.3',2026,'bat',season).records);
 assert.deepEqual(cohortPercentile('test001',2026,'bat','sc_xwoba','published'),{value:100,count:2});
 assert.equal(cohortPercentile('test001',2026,'bat','sc_xwoba','local'),null);
 installPublishedSavant([]);
});
