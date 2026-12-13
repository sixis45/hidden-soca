// Shared UI helpers: formatting, provenance chips, header/footer.
export const fmt = (v, d = 0) => v == null || !Number.isFinite(v) ? '—' : v.toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: d });
export const fmtCompact = v => v == null ? '—' : Math.abs(v) >= 1e6 ? fmt(v / 1e6, 2) + 'M' : Math.abs(v) >= 1e4 ? fmt(v / 1e3, 1) + 'k' : fmt(v);
export const pct = (v, d = 0) => v == null || !Number.isFinite(v) ? '—' : fmt(v * 100, d) + '%';
export const signedPct = (v, d = 1) => v == null || !Number.isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(v) * 100, d) + '%';
export const deltaClass = v => v == null ? '' : v > 0 ? 'delta-up' : v < 0 ? 'delta-down' : '';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthLabel = m => { const [y, mm] = m.split('M'); return `${MONTHS[+mm - 1]} ${y}`; };
export const monthShort = i => MONTHS[i];
export const dateLabel = iso => new Date(iso + (iso.length === 10 ? 'T12:00:00Z' : '')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const dateTimeLabel = iso => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Ljubljana' }) + ' CET';
export const ageLabel = iso => {
  const mins = Math.round((Date.now() - new Date(iso)) / 60000);
  if (mins < 2) return 'just now'; if (mins < 90) return `${mins} min ago`;
  const h = Math.round(mins / 60); if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
};
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CHIP_TEXT = { live: 'Live', snapshot: 'Snapshot', historical: 'Historical', estimate: 'Estimate', unavailable: 'Unavailable', stale: 'Stale' };
const CHIP_TITLE = {
  live: 'Fetched by your browser from the source just now.',
  snapshot: 'A near-real-time value captured by the data pipeline at the time shown — not refreshed while you view the page.',
  historical: 'Official or open statistics for a past period. Not a current count.',
  estimate: 'Derived by this site from historical data (e.g. a seasonal average). Not a measurement.',
  unavailable: 'No open, permitted data source exists or could be accessed.',
  stale: 'The last refresh of this source failed; showing the last good copy.',
};
export const chip = (kind, text) => `<span class="chip chip-${kind}" title="${esc(CHIP_TITLE[kind])}">${esc(text ?? CHIP_TEXT[kind])}</span>`;

export function header(active) {
  const links = [['index.html', 'Map', 'map'], ['destination.html?id=bled', 'Destinations', 'dest'], ['sources.html', 'Sources & limits', 'sources']];
  return `<a class="skip" href="#main">Skip to content</a>
  <header class="topbar"><div class="topbar-inner">
    <a class="brand" href="index.html"><span class="brand-mark">SLOVENIA <span>VISITOR INTEL</span></span><span class="brand-sub">open-data tourism dashboard</span></a>
    <nav class="nav" aria-label="Main">${links.map(([h, t, k]) => `<a href="${h}" ${k === active ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
    <div class="updated" id="updated"><span class="loading">Loading data…</span></div>
  </div></header>`;
}
export function setUpdated(status) {
  const el = document.getElementById('updated');
  if (!el) return;
  if (!status) { el.innerHTML = `${chip('unavailable')} pipeline status missing`; return; }
  const failing = Object.values(status.sources).filter(s => !s.ok).length;
  el.innerHTML = `Data refreshed <b>${dateTimeLabel(status.generatedAt)}</b> <span class="faint">(${ageLabel(status.generatedAt)})</span>` +
    (failing ? ` · <a href="sources.html">${chip('stale', `${failing} source${failing > 1 ? 's' : ''} failing`)}</a>` : '');
}
export const footer = () => `<footer class="footer">
  Data: <a href="https://www.stat.si/">SURS</a> (Vir: SURS) · <a href="https://ec.europa.eu/eurostat">Eurostat</a> (CC BY 4.0) · Weather <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0) and <a href="https://meteo.arso.gov.si/">ARSO</a> ·
  Parking <a href="https://www.lpt.si/">JP LPT</a>, <a href="https://www.tnp.si/">Triglav National Park</a> · Traffic counts <a href="https://podatki.gov.si/dataset/pldp-karte-prometnih-obremenitev">DRSI via OPSI</a> ·
  Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> (ODbL), basemap © <a href="https://carto.com/attributions">CARTO</a>, font Inter (OFL).
  No visitor counts on this site are invented: every figure is labelled Live, Snapshot, Historical, Estimate or Unavailable. <a href="sources.html">Full source list and limitations →</a>
</footer>`;
const CHIP_SHORT = { live: 'fetched by your browser just now', snapshot: 'captured by the data pipeline at the time shown', historical: 'official statistics for a past period', estimate: 'calculated from history, not measured', unavailable: 'no open, permitted source exists' };
export const provenanceLegend = () => `<div class="legend-row" aria-label="Data labels">${Object.keys(CHIP_SHORT).map(k => `<span>${chip(k)} <span class="small">${CHIP_SHORT[k]}</span></span>`).join('')}</div>`;

// WMO weather codes (Open-Meteo)
const WMO = { 0: 'Clear', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Rain showers', 81: 'Rain showers', 82: 'Violent showers', 85: 'Snow showers', 86: 'Snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm, hail', 99: 'Thunderstorm, hail' };
const WMO_ICON = c => c === 0 ? '☀' : c <= 2 ? '⛅' : c === 3 ? '☁' : c <= 48 ? '🌫' : c <= 67 || (c >= 80 && c <= 82) ? '🌧' : c <= 77 || c >= 85 && c <= 86 ? '❄' : '⛈';
export const wmo = c => ({ text: WMO[c] ?? `Code ${c}`, icon: WMO_ICON(c) });
