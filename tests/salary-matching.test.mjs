import test from 'node:test';
import assert from 'node:assert/strict';
import {matchObservations,parseEducationalCSV,findClub,matchContractSummaries} from '../public/workspace/salary-matching.mjs';
const season={year:2026,teams:[{id:'NYA',name:'New York Yankees'},{id:'NYN',name:'New York Mets'},{id:'CLE',name:'Cleveland Guardians'}],players:[{id:'one01',name:'José Example',clubs:{NYA:[]}},{id:'two01',name:'Jose Example',clubs:{NYN:[]}},{id:'three01',name:'Other',clubs:{CLE:[]}}]};
test('name plus club match only; ambiguous or missing club excluded',()=>{
 const rows=[{name:'Jose Example',club:'NYY',amount:800000},{name:'Jose Example',club:'Mets',amount:900000},{name:'Other',club:'NYY',amount:0},{name:'Jose Example',club:'NYY',amount:800000}];
 const r=matchObservations(season,rows,'opening_day_compensation','https://example.com');
 assert.deepEqual(r.records.map(x=>x.player_id),['one01','two01']);
 assert.equal(r.rejected.length,2);
 assert.equal(findClub(season.teams,'Cleveland Indians'),null); // aliases use current name, not inferred historic roster
});
test('educational CSV checks row count and dollar conversion',()=>{
 assert.deepEqual(parseEducationalCSV('Name,Salary,Team,Pos\n"Example",1.25,NYY,OF',1),[{name:'Example',club:'NYY',amount:1250000}]);
 assert.throws(()=>parseEducationalCSV('Name,Salary,Team,Pos\nExample,1.25,NYY,OF',2));
 assert.throws(()=>parseEducationalCSV('Name,Salary,Team,Pos\nExample,,NYY,OF',1));
});

test('future contract can reference different signing club without claiming prior roster membership',()=>{
 const r=matchContractSummaries(season,[{name:'Other',club:'Mets',start:2027,end:2031,total:100000000,note:'New deal',source:'https://example.com'}]);
 assert.equal(r.contracts[0][0],'three01');assert.equal(r.contracts[0][2],'NYN');
 assert.equal(matchContractSummaries(season,[{name:'Jose Example',club:'Mets',start:2027,end:2031,total:100000000}]).contracts.length,0);
});
