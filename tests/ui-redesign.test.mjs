import test from 'node:test';
import assert from 'node:assert/strict';
import {barChart,trendChart} from '../public/workspace/ui.mjs';
import {playerProfile,valuationView,comparisonView,franchiseView,clubView} from '../public/workspace/research.mjs';
import {newScenario,scenarioView,financeReport,tradeParticipants,lineupReport} from '../public/workspace/scenarios.mjs';
import {validEntry} from '../public/workspace/validation.mjs';
const t={id:'NYA',franchise:'NYY',name:'New York Yankees',league:'AL',division:'East',w:90,l:72,rs:700,ra:650,salary:null};
const p={id:'test001',name:'Test Player',birthYear:1999,clubs:{NYA:['CF']},positions:['CF'],salary:{},bat:{pa:500,hr:25,ops:.85},pitch:null};
const season={year:2025,teams:[t],players:[p,{...p,id:'test002',name:'Other Player',bat:{pa:450,hr:15,ops:.7}}]};
test('charts preserve missing, negative and zero values',()=>{
 const html=barChart('Test',[{label:'Missing',value:null},{label:'Negative',value:-3},{label:'Zero',value:0}]);
 assert.doesNotMatch(html,/Missing/);assert.match(html,/negative-fill/);assert.match(html,/Zero/);
 assert.match(trendChart('Trend',[{label:'2023',value:1},{label:'2024',value:null},{label:'2025',value:2}]),/M42.00 .* M638.00/);
});
test('profile tabs and season selection preserve full data',()=>{
 const html=playerProfile({...p,seasons:[{...p,year:2025}]},2025,false,'contract');
 assert.match(html,/id="profile-season"/);
 assert.match(html,/data-profile-panel="contract">/);
 assert.match(html,/data-profile-panel="overview" hidden/);
 assert.match(html,/Salary &amp; contract/);
 assert.match(html,/Career by season/);
});
test('tools render without replacing source data',()=>{
 assert.match(comparisonView(season,['test001','test002'],'bat',{bat:['hr','ops'],pitch:[]}),/compare-cards/);
 assert.match(franchiseView(season,{franchises:[t],seasons:[2025]}),/club-card/);
 assert.match(clubView(season,t,[{...t,year:2025}]),/Club home runs/);
 const model={name:'Test',role:'bat',position:'',minimum:0,weights:{ops:100}};
 assert.match(valuationView(season,model,null,false,null),/data-weight-slider="ops"/);
 const s=newScenario(2025,t);s.lineup[0]={id:p.id,position:'CF'};
 assert.match(scenarioView(season,t,s,null),/field-board/);
 assert.match(lineupReport(season,s),/Test Player/);
 assert.match(financeReport({...s.finance,contract:[{salary:1000000,war:null}]},t,2025,season.players),/Modeled annual cash/);
 assert.match(tradeParticipants(season,{kind:'trade',from:'NYA',to:'BOS'}),/trade-sides/);
 assert.equal(validEntry('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',{kind:'scenario',revision:1,payload:s}),true);
});
