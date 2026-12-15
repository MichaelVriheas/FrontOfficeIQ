import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { matchObservations,parseEducationalCSV,matchContractSummaries } from '../public/workspace/salary-matching.mjs';
const root=new URL('../public/baseball/',import.meta.url);
const load=async name=>JSON.parse(await readFile(new URL(name,root),'utf8'));
const sample=JSON.parse(await readFile(new URL('../data/financial/ap-opening-day-2026-selected.json',import.meta.url),'utf8'));
const records=[],coverage=[];
const current=await load('season/2026.json');
const match=matchObservations(current,sample.rows,'opening_day_compensation',sample.source);
records.push(...match.records);
coverage.push({year:2026,source:sample.source,additionalSource:sample.supplement,input:sample.rows.length,matched:match.records.length,unmatched:match.rejected.length,status:'partial snapshot'});
console.log('AP selected salary records',match.records.length,'of',sample.rows.length);
const contractSource=JSON.parse(await readFile(new URL('../data/financial/selected-contracts.json',import.meta.url),'utf8'));
const contractMatch=matchContractSummaries(current,contractSource);
console.log('Contract summaries matched',contractMatch.contracts.length,'of',contractSource.length);
const education=[
 {year:2019,expected:877,url:'https://www.lock5stat.com/datasets3e/BaseballSalaries2019.csv',fallback:'https://statmanrobin.r-universe.dev/Lock5Data/data/BaseballSalaries2019/csv',doc:'https://rdrr.io/cran/Lock5Data/man/BaseballSalaries2019.html'},
 {year:2024,expected:952,url:'https://www.lock5stat.com/datasets4e/BaseballSalaries2024.csv',fallback:'https://statmanrobin.r-universe.dev/Lock5Data/data/BaseballSalaries2024/csv',doc:'https://rdrr.io/cran/Lock5Data/man/BaseballSalaries2024.html'}
];
await Promise.all(education.map(async s=>{
 try{
  let csv,rows,download;
  for(const url of [s.url,s.fallback]){
   try{const res=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error('HTTP '+res.status);csv=await res.text();if(csv.length>500000)throw Error('Unexpected source size');rows=parseEducationalCSV(csv,s.expected);download=url;break;}catch(e){console.warn('Optional salary download:',s.year,e.message);}
  }
  if(!rows)throw Error('No validated educational download');
  const result=matchObservations(await load('season/'+s.year+'.json'),rows,'opening_day_salary',s.doc);
  records.push(...result.records);
  coverage.push({year:s.year,source:s.doc,download,sha256:createHash('sha256').update(csv).digest('hex'),input:rows.length,matched:result.records.length,unmatched:result.rejected.length,status:'educational snapshot'});
 }catch(e){
  coverage.push({year:s.year,source:s.doc,input:s.expected,matched:0,unmatched:s.expected,status:'download or validation unavailable'});
  console.warn('Optional salary dataset not included',s.year,e.message);
 }
}));
records.sort((a,b)=>a.year-b.year||a.player_id.localeCompare(b.player_id)||a.club.localeCompare(b.club));
coverage.sort((a,b)=>a.year-b.year);
await writeFile(new URL('financial-records.json',root),JSON.stringify({version:1,records,coverage,contracts:contractMatch.contracts,contractCoverage:{input:contractSource.length,matched:contractMatch.contracts.length}})+'\n');
console.log('Financial coverage:',JSON.stringify(coverage));
