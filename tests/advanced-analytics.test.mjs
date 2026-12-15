import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizePeriod,scorePlayers,MODEL_METRICS} from '../public/workspace/analysis.mjs';
import {validEntry} from '../public/workspace/validation.mjs';
test('expanded valuation weights can be saved',()=>{
 const id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
 const weights=Object.fromEntries(Object.keys(MODEL_METRICS.bat).map(k=>[k,k==='woba'?100:0]));
 assert.equal(validEntry(id,{kind:'model',revision:1,payload:{name:'Expanded',role:'bat',minimum:300,position:'',weights}}),true);
});
test('advanced period rate recomputation and incomplete wOBA',()=>{
 const c={seasons:[{year:2025,clubs:{A:[]},bat:{pa:100,ab:90,h:30,'2b':5,'3b':1,hr:4,bb:10,so:20,sb:4,cs:1,woba_num:40,woba_den:100,wraa:5,wrc:17}},{year:2026,clubs:{A:[]},bat:{pa:200,ab:180,h:50,'2b':10,'3b':0,hr:10,bb:20,so:40,sb:6,cs:4,woba_num:60,woba_den:200,wraa:3,wrc:27}}]};
 const s=summarizePeriod(c,'bat',2025,2026).stats;
 assert.equal(s.woba,1/3);assert.equal(s.wraa,8);assert.equal(s.wrc,44);assert.equal(s.sb_rate,2/3);assert.equal(s.tb,139);
 delete c.seasons[1].bat.woba_num;assert.equal(summarizePeriod(c,'bat',2025,2026).stats.woba,null);
});
test('pitcher strikeout and walk rates use correct direction',()=>{
 const p=[{id:'a',name:'A',positions:['P'],pitch:{ipouts:300,k_rate:.3,bb_rate:.05}},{id:'b',name:'B',positions:['P'],pitch:{ipouts:300,k_rate:.2,bb_rate:.1}}];
 assert.equal(scorePlayers(p,{role:'pitch',minimum:0,weights:{k_rate:1,bb_rate:1},position:''})[0].player.id,'a');
});
