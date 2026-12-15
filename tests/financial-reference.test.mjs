import test from 'node:test';
import assert from 'node:assert/strict';
import { reportedPayroll,payrollText,reportedCBT,reportedTax,playerFinancialSummary,playerSalaryPanel,installFinancialDataset,financialCoverageSummary,parseLedger,mergeLedger,ledgerCSV,HEADERS } from '../public/workspace/financial-reference.mjs';
const header=HEADERS.join(',');
const line='ohtansh01,LAN,2027,guaranteed_cash,2000000,https://example.com/report';
test('reported team observations distinguish years and precision',()=>{
 assert.equal(reportedPayroll({name:'San Francisco Giants'},2025).amount,182918169);
 assert.equal(payrollText({name:'San Francisco Giants'},2026),'$197.6M');
 assert.equal(reportedPayroll({name:'Oakland Athletics'},2023).amount,62678156);
 assert.equal(reportedPayroll({name:'Unknown'},2026),null);
 assert.equal(reportedPayroll({name:'San Francisco Giants'},2022),null);
});
test('ledger validates IDs, amounts, source, duplicates and round trip',()=>{
 const ids=new Set(['ohtansh01']);
 const records=parseLedger(header+'\n'+line,ids);
 assert.equal(records[0].amount,2000000);
 assert.deepEqual(parseLedger(ledgerCSV(records),ids),records);
 assert.throws(()=>parseLedger(header+'\n'+line+'\n'+line,ids),/Duplicate/);
 assert.throws(()=>parseLedger(header+'\n'+line,new Set()),/Player ID/);
 assert.throws(()=>parseLedger(header+'\n'+line.replace('2000000',''),ids));
 assert.throws(()=>parseLedger(header+'\n'+line.replace('https://','javascript:'),ids));
 assert.equal(mergeLedger(records,[{...records[0],amount:0}])[0].amount,0);
});

test('historical tax and payroll are distinct',()=>{
 assert.equal(reportedPayroll({name:'Cleveland Indians'},2020).amount,36441612);
 assert.equal(reportedCBT({name:'Cleveland Indians'},2021).amount,62212834);
 assert.equal(reportedCBT({name:'Los Angeles Dodgers'},2025).amount,417341608);
 assert.equal(reportedTax({name:'San Francisco Giants'},2024).amount,2421788);
 assert.equal(reportedTax({name:'Oakland Athletics'},2024).amount,0);
 assert.equal(reportedCBT({name:'Los Angeles Dodgers'},2026),null);
});

test('profile identifies salary rate, bonuses and extension separately',()=>{
 const c={id:'crowape01',name:'Pete Crow-Armstrong',seasons:[{year:2026,salary:{}}]};
 const v=playerFinancialSummary(c,2026,[]);
 assert.equal(v.contract[5],115000000);
 assert.equal(v.selected.length,1);
 assert.equal(v.selected[0].amount,894000);
 assert.equal(v.records.filter(r=>r.kind==='guaranteed_cash').reduce((s,r)=>s+r.amount,0),110000000);
 assert.equal(v.records.find(r=>r.kind==='signing_bonus').amount,5000000);
 assert.equal(v.records.find(r=>r.kind==='performance_bonus').amount,3548994);
 assert.match(playerSalaryPanel(c,2026),/\$894,000/);
 assert.match(playerSalaryPanel(c,2026),/\$115,000,000/);
});
test('historic salary survives without any contract; missing never becomes zero',()=>{
 const c={id:'example01',name:'Example',seasons:[{year:2000,salary:{NYA:123456}}]};
 assert.equal(playerFinancialSummary(c,2000,[]).selected[0].amount,123456);
 assert.equal(playerFinancialSummary(c,2001,[]).selected.length,0);
 assert.match(playerSalaryPanel(c,2001),/No sourced salary for 2001/);
});

test('installed snapshot appears in a profile without changing historical salary or cash',()=>{
 const row={player_id:'example01',club:'NYA',year:2026,kind:'opening_day_compensation',amount:900000,source:'https://example.com/report'};
 installFinancialDataset({version:1,records:[row],coverage:[{year:2026,input:1,matched:1,status:'partial'}],contracts:[]},new Map([['example01','Example']]));
 const c={id:'example01',name:'Example',seasons:[{year:2026,salary:{}}]};
 const result=playerFinancialSummary(c,2026,[]);
 assert.equal(result.selected[0].amount,900000);
 assert.equal(result.selected[0].kind,'opening_day_compensation');
 assert.match(financialCoverageSummary(),/2026: 1 \/ 1/);
 assert.match(playerSalaryPanel(c,2026),/\$900,000/);
 installFinancialDataset({version:1,records:[],coverage:[]},new Set());
});
