import test from 'node:test';
import assert from 'node:assert/strict';
import { reportedPayroll,payrollText,reportedCBT,reportedTax,parseLedger,mergeLedger,ledgerCSV,HEADERS } from '../public/workspace/financial-reference.mjs';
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
