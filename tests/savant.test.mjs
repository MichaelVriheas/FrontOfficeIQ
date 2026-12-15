import test from 'node:test';
import assert from 'node:assert/strict';
import {setSavantIds,savantProfileUrl,savantProfileLink} from '../public/workspace/savant.mjs';
import {BAT_METRICS,PITCH_METRICS,MODEL_METRICS} from '../public/workspace/analysis.mjs';
import {migrateRetiredStatcast} from '../public/workspace/storage.mjs';
test('direct player links, historical omission and unmatched fallback',()=>{
 setSavantIds({'663656':'tuckeky01'});
 const c={id:'tuckeky01',name:'Kyle Tucker',seasons:[{year:2026}]};
 assert.equal(savantProfileUrl(c),'https://baseballsavant.mlb.com/savant-player/663656');
 assert.match(savantProfileLink(c),/View Statcast profile/);
 assert.equal(savantProfileLink({...c,seasons:[{year:1915}]}),'');
 assert.match(savantProfileLink({...c,id:'unknown01'}),/Find Statcast profile/);
});
test('removed metrics and saved entry migration',()=>{
 assert.equal(BAT_METRICS.length+PITCH_METRICS.length,71);
 assert.ok(!Object.keys(MODEL_METRICS.bat).some(k=>k.startsWith('sc_')));
 const entry={kind:'model',payload:{role:'bat',weights:{ops:40,sc_xwoba:60}}};
 assert.deepEqual(migrateRetiredStatcast(entry).payload.weights,{ops:40});
 assert.deepEqual(migrateRetiredStatcast({kind:'model',payload:{role:'pitch',weights:{sc_xera:100}}}).payload.weights,{era:100});
 assert.deepEqual(migrateRetiredStatcast({kind:'comparison',payload:{role:'bat',columns:['ops','sc_xwoba']}}).payload.columns,['ops']);
});
