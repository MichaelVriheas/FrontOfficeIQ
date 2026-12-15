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
