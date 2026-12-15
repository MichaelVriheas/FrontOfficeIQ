import { h, usd, table, button, csvCell } from './ui.mjs';
// Independently recorded financial facts. Last column: rounded September 2026 LRD observations.
const ROWS=[["Angels",230450201,178975716,207406579,179.8],["Astros",212152828,244875028,236422020,249.5],["Athletics",62678156,66467058,80981480,98.7],["Blue Jays",217771850,218430267,253085735,275.4],["Braves",201457158,233983496,218594102,263.9],["Brewers",133626152,120338616,124894611,143.5],["Cardinals",173076856,178307638,139054024,94.7],["Cubs",195546627,229724211,212035018,248.8],["Diamondbacks",128891972,177136401,185110923,192.8],["Dodgers",241318147,270841245,345260789,338],["Giants",199846286,210889334,182918169,197.6],["Guardians",96142370,109502409,104157260,74.2],["Mariners",136588413,145385974,167294695,170.5],["Marlins",109452470,98142446,68748295,83],["Mets",319533995,333262507,342075298,346.8],["Nationals",110743794,130310823,107686884,90.3],["Orioles",79264089,105416838,165575762,169.2],["Padres",257201438,171989899,217572711,223.9],["Phillies",249224162,249094493,291917801,291.7],["Pirates",72518237,87300901,87229698,107.6],["Rangers",241138664,240847326,229863693,192.5],["Rays",83828478,90342690,80783818,98.3],["Red Sox",203096349,188194381,198195741,210.2],["Reds",93330389,106970322,121385819,128.3],["Rockies",161308532,151284860,128727478,117],["Royals",100299784,121823972,141476898,149.8],["Tigers",125411146,101035919,162891087,202.1],["Twins",166950772,132543419,128985983,109.5],["White Sox",178557920,153903789,87847134,98],["Yankees",283769980,310916392,301524971,304.6]];
const AP23='https://www.thescore.com/mlb/news/3233651/major-league-baseball-final-payrolls-2024-vs-2023-list';
const AP25='https://www.thescore.com/mlb/news/3524306';
const LRD26='https://www.latimes.com/sports/story/2026-09-28/woeful-mets-outspend-dodgers-payrolls-guardians-rays-white-sox-win-cheap';
const AP26='https://www.thescore.com/mlb/news/3518598/2026-major-league-baseball-salaries';
const OHTANI='https://www.mlb.com/news/shohei-ohtani-dodgers-deal-deferrals-explained';
const SOTO='https://www.mlb.com/news/juan-soto-agrees-to-contract-with-mets-sources';
const JUDGE='https://www.mlb.com/news/aaron-judge-signs-nine-year-contract-with-yankees';
const WITT='https://www.mlb.com/news/bobby-witt-jr-discusses-extension';
const CONTRACTS=[
 ['ohtansh01','Shohei Ohtani','LAN',2024,2033,700000000,'$680M deferred; $2M paid annually 2024–33, $68M annually 2034–43. Approximate annual CBT value $46M.',OHTANI],
 ['sotoju01','Juan Soto','NYN',2025,2039,765000000,'Original terms: $75M signing bonus, opt-out after 2029, no deferrals; reported full no-trade clause. Future terms conditional.',SOTO],
 ['judgeaa01','Aaron Judge','NYA',2023,2031,360000000,'Original nine-year agreement; nominal AAV $40M. Annual cash schedule not inferred from AAV.',JUDGE],
 ['wittbo02','Bobby Witt Jr.','KCA',2024,2034,288700000,'Original 11 guaranteed seasons; club option could extend through 2037. Future terms conditional.',WITT]
];
const SEED=[
 ...Array.from({length:20},(_,i)=>({player_id:'ohtansh01',club:'LAN',year:2024+i,kind:'guaranteed_cash',amount:i<10?2000000:68000000,source:OHTANI})),
 ...Array.from({length:10},(_,i)=>({player_id:'ohtansh01',club:'LAN',year:2024+i,kind:'cbt_estimate',amount:46000000,source:OHTANI})),
 {player_id:'sotoju01',club:'NYN',year:2026,kind:'reported_compensation',amount:61875000,source:AP26},
 {player_id:'bellico01',club:'NYA',year:2026,kind:'reported_compensation',amount:42500000,source:AP26}
];

// Final 2020 regular payroll (shortened season), and independently reported historical CBT measures.
const EXTRA=[["Angels",69858103,198984916,193269044,232971346,221351742,0],["Astros",81422510,206641209,210686230,226272705,245991459,6483041],["Athletics",37304214,102225663,65325365,81759852,118141841,0],["Blue Jays",54610530,166054167,198543787,257798413,286135551,0],["Braves",62896993,172630704,214092505,248797681,234800685,14026496],["Brewers",41514490,131990136,153006350,151785069,143503166,0],["Cardinals",69331172,198350234,174439667,186465650,153544320,0],["Cubs",80584972,165665645,180512338,230302842,231124468,570309],["Diamondbacks",40297203,109387132,118290204,154506985,216099333,0],["Dodgers",98596239,285599944,293330382,268198867,417341608,103016896],["Giants",66710217,173481453,171423107,218452983,225357291,2421788],["Guardians",36441612,62212834,91592881,136663802,128186431,0],["Mariners",55213899,102679174,145137950,183361816,194481145,0],["Marlins",46304592,82332229,114348173,134909166,86926975,0],["Mets",83386464,207728776,299842423,374676003,346670456,97115609],["Nationals",76195840,174582117,160500353,134648242,133693002,0],["Orioles",23487072,76348794,82898023,89408287,179321070,0],["Padres",76324784,216467391,235082125,291204162,270351396,0],["Phillies",65073877,209370501,244413284,255327012,314329912,14351954],["Pirates",24056794,61812141,75399389,89774934,108626221,0],["Rangers",75194495,111309808,160505146,242135712,241380966,10807106],["Rays",29411350,89833652,125261660,131842751,103438452,0],["Red Sox",64338341,207640471,236149678,225767320,248859139,0],["Reds",57693627,144248891,125021497,113029357,144256289,0],["Rockies",57342920,117210393,172251358,193328169,146730542,0],["Royals",39188531,108026769,114324301,119437120,180975889,0],["Tigers",44920345,103879667,152359282,146479739,188162067,0],["Twins",52627942,145511247,173198565,177100325,141653205,0],["White Sox",52591640,177837827,215631300,200575358,91811137,0],["Yankees",83561405,208418540,267753417,296332629,319522564,62512111]];
const EXTRA_SOURCES={
 payroll20:'https://www.thescore.com/mlb/news/2074488',
 cbt21:'https://www.thescore.com/mlb/news/2257302',
 cbt22:'https://www.thescore.com/mlb/news/2550809/2022-luxury-tax-payrolls',
 cbt23:'https://www.thescore.com/mlb/news/2802489',
 cbt25:'https://apnews.com/article/baseball-taxes-9e4afb0bddd688fc7ffee334b4a348fe',
 tax24:'https://www.thescore.com/mlb/news/3233650'
};
function clubMatch(team){
 if(typeof team?.name!=='string')return null;
 const name=team.name.trim().toLowerCase().replace(/cleveland indians$/,'cleveland guardians');
 return EXTRA.find(r=>name===r[0].toLowerCase()||name.endsWith(' '+r[0].toLowerCase()))??null;
}
export function reportedCBT(team,year){
 const index={2021:2,2022:3,2023:4,2025:5}[year];
 const row=clubMatch(team);
 return row&&index?{amount:row[index],source:EXTRA_SOURCES['cbt'+String(year).slice(-2)]}:null;
}
export function reportedTax(team,year){
 const row=clubMatch(team);
 return row&&year===2024?{amount:row[6],source:EXTRA_SOURCES.tax24}:null;
}

export function reportedPayroll(team,year){
 if(year===2020){const row=clubMatch(team);return row?{amount:row[1],rounded:false}:null;}
 if(![2023,2024,2025,2026].includes(year)||typeof team?.name!=='string')return null;
 const name=team.name.trim().toLowerCase();
 const row=ROWS.find(r=>name===r[0].toLowerCase()||name.endsWith(' '+r[0].toLowerCase()));
 return row?{amount:year===2026?Math.round(row[4]*1e6):row[year-2022],rounded:year===2026}:null;
}
export function payrollText(team,year){
 const r=reportedPayroll(team,year);
 return r?(r.rounded?'$'+(r.amount/1e6).toFixed(1)+'M':usd(r.amount)):'—';
}
export function payrollNote(year){
 if(year===2020)return '<p class="muted">Final 2020 payroll reflects the shortened 60-game season and prorated compensation. <a href="'+EXTRA_SOURCES.payroll20+'">Source</a>.</p>';
 if(![2023,2024,2025,2026].includes(year))return '';
 return '<p class="muted">'+(year===2026?'September 28 LRD salary commitments, rounded to $0.1M; not final 40-man payroll.':'Final reported 40-man payroll, including bonuses and other adjustments; some deferred amounts discounted.')+
 ' Neither is a cash-payment schedule or CBT payroll. <a href="'+(year===2026?LRD26:year===2023?AP23:AP25)+'">Source</a>.</p>';
}
const KEY='frontofficeiq.financial-ledger.v1';
export const HEADERS=['player_id','club','year','kind','amount','source'];
const KINDS=['reported_compensation','guaranteed_cash','cbt_estimate','team_payroll','team_cbt','team_tax'];
const LABELS={reported_compensation:'Reported compensation',guaranteed_cash:'Guaranteed cash',cbt_estimate:'Estimated player CBT',team_payroll:'Reported team payroll',team_cbt:'Team CBT payroll',team_tax:'Team tax bill'};
const key=r=>[r.player_id,r.club,r.year,r.kind].join('/');
function validate(r){
 if(!r||!KINDS.includes(r.kind)||!/^([A-Z0-9]{2,4})$/.test(r.club)||!Number.isSafeInteger(r.year)||r.year<1871||r.year>2100||!Number.isSafeInteger(r.amount)||r.amount<0||r.amount>2e9)throw Error('Invalid club, year, financial type or dollar amount.');
 if(r.kind.startsWith('team_')?r.player_id!=='':!(/^[a-z0-9]{3,16}$/.test(r.player_id)))throw Error('Team records need a blank player ID; player records require an existing database ID.');
 if(typeof r.source!=='string'||r.source.length>500||!/^https:\/\//i.test(r.source))throw Error('Provide a source URL beginning with https://.');
 const u=new URL(r.source); if(u.protocol!=='https:'||!u.hostname||u.username||u.password)throw Error('Invalid source URL.');
 return {player_id:r.player_id,club:r.club,year:r.year,kind:r.kind,amount:r.amount,source:r.source};
}
export function parseLedger(text,knownIds){
 if(typeof text!=='string'||text.length>1500000)throw Error('Choose a CSV under 1.5 MB.');
 // Six-column UTF-8 CSV, supports quoted fields and escaped quotes; no multiline fields.
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(l=>l.trim());
 const parse=line=>{
   const out=[];let field='',quoted=false,closed=false;
   for(let i=0;i<line.length;i++){
     const c=line[i];
     if(quoted){if(c==='"'){if(line[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;}
     else if(c===','){out.push(field.trim());field='';closed=false;}
     else if(c==='"'&&!field&&!closed)quoted=true;
     else {if(closed||c==='"')throw Error('Invalid CSV quotation.');field+=c;}
   }
   if(quoted)throw Error('Unclosed CSV field.');
   out.push(field.trim());return out;
 };
 if(!lines.length||parse(lines.shift()).join(',')!==HEADERS.join(','))throw Error('Use the supplied CSV header and column order.');
 if(!lines.length||lines.length>5000)throw Error('Import 1–5,000 records at a time.');
 const seen=new Set();
 return lines.map((line,i)=>{
   try{
    const cells=parse(line);
    if(cells.length!==6||!/^\d{4}$/.test(cells[2])||!/^\d+$/.test(cells[4]))throw Error('Expected six fields and whole dollar amounts.');
    const [player_id,club,year,kind,amount,source]=cells;
    const r=validate({player_id,club,year:Number(year),kind,amount:Number(amount),source});
    if(player_id&&knownIds&&!knownIds.has(player_id))throw Error('Player ID not in the database: '+player_id);
    if(seen.has(key(r)))throw Error('Duplicate player/club/year/type.');
    seen.add(key(r));return r;
   }catch(e){throw Error('CSV row '+(i+2)+': '+e.message);}
 });
}
export function readLedger(){
 const v=JSON.parse(localStorage.getItem(KEY)??'[]');
 if(!Array.isArray(v)||v.length>5000)throw Error('Invalid local financial ledger.');
 const seen=new Set();return v.map(x=>{const r=validate(x);if(seen.has(key(r)))throw Error('Duplicate local financial record.');seen.add(key(r));return r;});
}
export function mergeLedger(current,incoming){
 const map=new Map(current.map(r=>[key(r),validate(r)]));
 for(const item of incoming){const r=validate(item);map.set(key(r),r);}
 if(map.size>5000)throw Error('Financial ledger supports at most 5,000 local records.');
 return [...map.values()];
}
export function saveLedger(rows){localStorage.setItem(KEY,JSON.stringify(rows.map(validate)));}
export function clearLedger(){localStorage.removeItem(KEY);}
export function ledgerCSV(rows){return [HEADERS,...rows.map(r=>HEADERS.map(k=>r[k]))].map(r=>r.map(csvCell).join(',')).join('\r\n');}
function safeLocal(){try{return readLedger();}catch{return [];}}
function allRecords(){
 // User values never overwrite published records; matching keys remain distinct.
 return [...SEED.map(r=>({...r,origin:'Published reference'})),...safeLocal().map(r=>({...r,origin:'User supplied — unverified'}))];
}
function sourceLink(r){return '<a href="'+h(r.source)+'" target="_blank" rel="noopener noreferrer">Source</a>';}
function financialTable(rows){
 return table('Financial records',['Year','Club','Player ID','Measure','Amount','Origin','Evidence'],
 rows.map(r=>[h(r.year),h(r.club),h(r.player_id||'Team'),h(LABELS[r.kind]),[usd(r.amount),'numeric'],h(r.origin),sourceLink(r)]));
}
export function playerSalaryPanel(career){
 const contract=CONTRACTS.find(r=>r[0]===career.id&&r[1]===career.name);
 const records=allRecords().filter(r=>r.player_id===career.id).sort((a,b)=>a.year-b.year);
 return '<section class="panel"><h3>Financial and contract references</h3>'+
 (contract?'<p><strong>'+usd(contract[5])+'</strong> · '+h(contract[3])+'–'+h(contract[4])+' · original nominal agreement</p><p>'+h(contract[6])+' <a href="'+h(contract[7])+'">Source</a>.</p>':'<p class="muted">No published contract summary in this release.</p>')+
 (records.length?financialTable(records):'<p class="muted">No additional financial records. Historical salaries remain below.</p>')+
 '<p class="muted">Published references may not reflect later amendments or trades. <a href="'+AP26+'">2026 AP salary research</a> · import your own authorized records in Settings.</p></section>';
}
export function payrollPanel(team,year){
 const ref=reportedPayroll(team,year),cbt=reportedCBT(team,year),tax=reportedTax(team,year);
 const records=allRecords().filter(r=>r.club===team.id&&r.year===year);
 const future=allRecords().filter(r=>r.club===team.id&&r.year>year&&r.kind==='guaranteed_cash');
 const subtotal=origin=>Object.entries(future.filter(r=>r.origin===origin).reduce((o,r)=>(o[r.year]=(o[r.year]??0)+r.amount,o),{})).sort((a,b)=>Number(a[0])-Number(b[0]));
 const summary=['Published reference','User supplied — unverified'].flatMap(origin=>subtotal(origin).map(([y,v])=>[h(y),h(origin),[usd(v),'numeric']]));
 return '<section class="panel"><h2>Financial references</h2>'+
 (ref?'<p><strong>'+h(payrollText(team,year))+'</strong> · published team financial reference</p>'+payrollNote(year):'<p class="muted">No additional published payroll figure for this club and season.</p>')+
 (cbt?'<p><strong>'+usd(cbt.amount)+'</strong> · final reported CBT payroll. '+sourceLink(cbt)+'</p>':'')+
 (tax?'<p><strong>'+usd(tax.amount)+'</strong> · final reported luxury tax bill. '+sourceLink(tax)+'</p>':'')+
 (records.length?financialTable(records):'')+
 (summary.length?'<h3>Known future cash payments — incomplete coverage</h3>'+table('Future cash',['Payment year','Origin','Known subtotal'],summary):'')+
 '<p class="muted">These are partial observations, not a complete team cash schedule or validated roster. No value automatically populates cash or CBT assumptions. Import records in Settings.</p></section>';
}
export function financialSettings(){
 let count=0,error='';try{count=readLedger().length;}catch(e){error=e.message;}
 return '<section class="panel"><h2>Financial data ledger</h2><p class="muted">'+h(error||count+' local records. Imported amounts are user supplied and never treated as verified or merged with published figures.')+'</p>'+
 '<p>Import CSV with player ID (from profile), club code, year, kind, whole US dollars and HTTPS source. Leave player ID blank for team totals. Supported kinds: '+h(KINDS.join(', '))+'. Same-key local records are replaced only after confirmation.</p>'+
 '<label>Paste CSV<textarea id="financial-csv" rows="5" placeholder="'+h(HEADERS.join(','))+'"></textarea></label>'+
 '<label>Or choose a CSV file<input id="financial-file" type="file" accept=".csv,text/csv"></label>'+
 '<div class="actions">'+button('financial-template','Download CSV template')+button('financial-import','Validate and import')+button('financial-export','Export local financial data')+button('financial-clear','Clear financial data','','danger')+'</div>'+
 '<p class="muted">Financial exports are separate from the existing workspace JSON backup. <a href="https://roadsidephotos.sabr.org/baseball/data.htm">SABR historical payroll research, 1977–2004</a>.</p></section>';
}

export function tradeFinancialSummary(draft,season){
 if(draft.kind!=='trade')return '';
 const records=allRecords();
 const rows=[];
 for(const [club,ids] of [[draft.from,draft.tradeOut??[]],[draft.to,draft.tradeIn??[]]]){
  for(const id of ids){
   const player=season.players.find(p=>p.id===id);
   const observed=records.filter(r=>r.player_id===id&&r.club===club&&r.year===season.year);
   const hist=player?.salary?.[club];
   if(Number.isFinite(hist))rows.push([h(club),h(player.name),'Lahman reported salary',usd(hist),'Historical source']);
   for(const r of observed)rows.push([h(club),h(player?.name??id),h(LABELS[r.kind]),usd(r.amount),h(r.origin)]);
   if(!observed.length&&!Number.isFinite(hist))rows.push([h(club),h(player?.name??id),'No financial record','—','Unknown']);
  }
 }
 return rows.length?'<h3>Available financial references</h3><p class="muted">These amounts have different definitions and are not a computed trade impact. Missing salary, rights and retention terms prevent validated payroll changes.</p>'+table('Trade financial references',['Club','Player','Measure','Amount','Origin'],rows):'';
}
