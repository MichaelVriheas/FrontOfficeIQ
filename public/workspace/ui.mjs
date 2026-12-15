export const h = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);

export const missing = '—';
const count = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const n = value => Number.isFinite(value) ? count.format(value) : missing;
export const usd = value => Number.isFinite(value) ? money.format(value) : missing;
export const fold = value => String(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function stat(value, unit = 'count') {
  if (!Number.isFinite(value)) return missing;
  switch (unit) {
    case 'slash': return value.toFixed(3).replace(/^0\./, '.');
    case 'rate': return value.toFixed(2);
    case 'index': return Math.round(value).toString();
    case 'pct': return (100 * value).toFixed(1) + '%';
    case 'innings': return Math.floor(value / 3) + '.' + (value % 3);
    default: return n(value);
  }
}

export function option(value, label, selected) {
  return '<option value="' + h(value) + '"' + (String(value) === String(selected) ? ' selected' : '') + '>' + h(label) + '</option>';
}

export function heading(title, caption = '', actions = '') {
  return '<header class="heading"><div><h1>' + h(title) + '</h1>' +
    (caption ? '<p class="muted">' + h(caption) + '</p>' : '') + '</div>' +
    (actions ? '<div class="actions">' + actions + '</div>' : '') + '</header>';
}

export function table(label, headers, rows) {
  return '<div class="table-wrap" role="region" aria-label="' + h(label) + '" tabindex="0"><table>' +
    '<thead><tr>' + headers.map(v => typeof v === 'string' ? '<th scope="col">' + h(v) + '</th>' : v.th).join('') +
    '</tr></thead><tbody>' + (rows.length ? rows.map(row => '<tr>' + row.map((cell, i) =>
      Array.isArray(cell) ? '<td class="' + cell[1] + '">' + cell[0] + '</td>' : '<td' + (i === 0 ? ' class="first"' : '') + '>' + cell + '</td>'
    ).join('') + '</tr>').join('') :
    '<tr><td class="muted" colspan="' + headers.length + '">No records match.</td></tr>') +
    '</tbody></table></div>';
}

export const metrics = pairs => '<dl class="metrics">' + pairs.map(([label, value]) =>
  '<div class="metric"><dt>' + h(label) + '</dt><dd>' + h(value) + '</dd></div>').join('') + '</dl>';

export function button(action, label, value = '', css = '') {
  return '<button type="button" data-action="' + h(action) + '"' + (value !== '' ? ' data-value="' + h(value) + '"' : '') +
    (css ? ' class="' + h(css) + '"' : '') + '>' + h(label) + '</button>';
}

export const playerButton = player => button('profile', player.name, player.id, 'text');

export function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function csvCell(value) {
  const safe = String(value ?? '');
  const text = typeof value === 'string' && /^\s*[=+\-@\t\r]/.test(safe) ? "'" + safe : safe;
  return '"' + text.replace(/"/g, '""') + '"';
}

export function barChart(title,rows,format=n,note=''){
 const valid=rows.filter(r=>Number.isFinite(r.value));if(!valid.length)return '<p class="empty">No reported observations for '+h(title.toLowerCase())+'.</p>';
 const max=Math.max(1e-9,...valid.map(r=>Math.abs(r.value)));
 return '<figure class="bar-chart"><figcaption>'+h(title)+'</figcaption>'+(note?'<p class="muted">'+h(note)+'</p>':'')+valid.map(r=>'<div class="chart-row"><span class="chart-label">'+(r.labelHtml??h(r.label))+'</span><span class="chart-track" aria-hidden="true"><span class="chart-fill'+(r.value<0?' negative-fill':'')+'" style="width:'+Math.min(100,Math.abs(r.value)/max*100).toFixed(2)+'%"></span></span><span class="chart-number" title="'+h(r.label+': '+format(r.value))+'">'+h(format(r.value))+'</span></div>').join('')+'</figure>';
}
export function trendChart(title,rows,format=n,note=''){
 const valid=rows.filter(r=>Number.isFinite(r.value));if(!valid.length)return '<p class="empty">No reported observations for '+h(title.toLowerCase())+'.</p>';
 const lo=Math.min(...valid.map(r=>r.value)),hi=Math.max(...valid.map(r=>r.value)),y=v=>hi===lo?68:108-(v-lo)/(hi-lo)*80,x=i=>rows.length===1?340:42+i*596/(rows.length-1);
 let path='',prev=false;
 const points=rows.map((r,i)=>{if(!Number.isFinite(r.value)){prev=false;return '';}path+=(prev?' L':' M')+x(i).toFixed(2)+' '+y(r.value).toFixed(2);prev=true;return '<circle tabindex="0" cx="'+x(i).toFixed(2)+'" cy="'+y(r.value).toFixed(2)+'" r="4"><title>'+h(r.label+': '+format(r.value))+'</title></circle>';}).join('');
 return '<figure class="trend-chart"><figcaption>'+h(title)+'</figcaption>'+(note?'<p class="muted">'+h(note)+'</p>':'')+'<svg viewBox="0 0 680 148" role="img" aria-label="'+h(title)+'"><path class="grid-line" d="M42 28H638 M42 68H638 M42 108H638"/><text x="2" y="22">'+h(format(hi))+'</text><text x="2" y="123">'+h(format(lo))+'</text><path class="trend-line" d="'+path+'"/>'+points+'<text x="42" y="142">'+h(rows[0].label)+'</text><text x="638" y="142" text-anchor="end">'+h(rows.at(-1).label)+'</text></svg><p class="muted">Hover or focus a point for its value. Gaps indicate missing data.</p></figure>';
}
export const compactMoney=v=>Number.isFinite(v)?(Math.abs(v)>=1e6?(v<0?'−':'')+'$'+(Math.abs(v)/1e6).toFixed(1)+'M':usd(v)):'—';
const clubColors={NYA:'#7e91bc',NYN:'#f28b47',BOS:'#e5777b',LAN:'#719df5',SFN:'#f5a062',CHN:'#719af2',CHA:'#b6c1cf',ATL:'#e47b83',PHI:'#ee7c87',HOU:'#ed9c58',SEA:'#65cbbd',SDN:'#d9b879',TOR:'#6ea9ef',BAL:'#f5a15d',DET:'#8faaf4',CLE:'#e3818a',MIN:'#bd9ce8',KCA:'#7eabf1',TEX:'#7c9de7',ANA:'#eb838b',OAK:'#70c6a1',ATH:'#70c6a1',TBA:'#86b7eb',MIA:'#65cbe1',MIL:'#dfc176',CIN:'#ec7c84',SLN:'#e7848b',PIT:'#e4c674',COL:'#a899e9',ARI:'#e58b92',WAS:'#e7848b'};
// UI aliases only: preserve original Lahman/Retrosheet IDs for data joins and saved work.
const clubAliases={"CHN":"CHC","CHA":"CWS","NYA":"NYY","NYN":"NYM","LAN":"LAD","SFN":"SF","SDN":"SD","SLN":"STL","KCA":"KC","TBA":"TB","WAS":"WSH","ATH":"ATH"};
export const clubAbbr=code=>Object.hasOwn(clubAliases,code)?clubAliases[code]:code??missing;
export const clubAbbrList=(codes,separator=' / ')=>codes.map(clubAbbr).join(separator);
export function clubMark(code){return '<span class="club-mark" style="--club-color:'+(Object.hasOwn(clubColors,code)?clubColors[code]:'var(--accent)')+'">'+h(code?clubAbbr(code):'MLB')+'</span>';}
