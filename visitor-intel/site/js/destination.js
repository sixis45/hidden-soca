import { loadAll, monthlyFor, dailyFor, latestDayIntensity, seasonalBaseline, latestMonthIntensity, monthSummary, bedplaces, lastIndex, pearson, INTENSITY } from './data.js';
import { header, footer, setUpdated, chip, fmt, fmtCompact, pct, signedPct, deltaClass, dateLabel, monthLabel, monthShort, dateTimeLabel, ageLabel, esc, wmo } from './ui.js';
import { liveWeather } from './weather.js';
import { setup, C, yAxis, xAxis, tooltipNum, tableView } from './charts.js';

document.getElementById('header').innerHTML = header('dest');
setup();
const main = document.getElementById('main');
const data = await loadAll().catch(e => { main.innerHTML = `<p class="err">Could not load data: ${esc(e.message)}</p>`; throw e; });
setUpdated(data.status);
const id = new URLSearchParams(location.search).get('id') ?? 'bled';
const d = data.destinations.find(x => x.id === id) ?? data.destinations[0];
document.title = `${d.name} — Slovenia Visitor Intelligence`;

const m = monthlyFor(d, data);
const ds = dailyFor(d, data);
const sum = monthSummary(d, data);
const beds = bedplaces(d, data);
const latest = d.regionLevel ? latestMonthIntensity(d, data) : latestDayIntensity(d, data);
const typical = seasonalBaseline(d, data);
const wx = data.arso?.nearest?.[d.id];
const weatherHist = await fetch('data/weather-history.json').then(r => r.ok ? r.json() : null).catch(() => null);
const W = weatherHist?.points?.[d.id];
const live = Object.entries(data.live?.sources ?? {}).filter(([, s]) => s.dest === d.id);
const osm = data.osm?.lots?.[d.id] ?? [];
const osmSum = data.osm?.summary?.[d.id];
const pldp = data.pldp?.sites?.[d.id] ?? [];

// bed utilisation over the last 12 months = overnight stays / (bedplaces × days)
let util = null;
if (m && beds) {
  const i = lastIndex(m.nights.total);
  let n = 0; for (let k = i - 11; k <= i; k++) n += m.nights.total[k] ?? 0;
  util = n / (beds.beds * 365);
}

const kpi = (label, value, sub, kind) => `<div class="card kpi"><div class="label"><span>${label}</span>${chip(kind)}</div><div class="value">${value}</div><div class="sub">${sub}</div></div>`;
const intensitySwatch = it => it?.intensity ? `<span class="swatch" style="background:${it.intensity.hex}"></span>` : '';

document.getElementById('dest-band').innerHTML = `
  <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Map</a> / ${esc(d.name)}</nav>
  <div class="hero" style="margin:0">
    <div style="max-width:780px"><div class="eyebrow">${d.regionLevel ? 'Statistical region' : 'Destination'}</div><h1>${esc(d.name)}</h1><p class="lede">${esc(d.blurb)}</p>
      <p class="small" style="color:rgba(255,255,255,.6)">${d.regionLevel ? 'SURS statistical region' : `Municipalities: ${d.municipalities.map(x => esc(x.name)).join(', ')}`}</p>
      <div class="kicker">
        ${latest?.intensity ? `<span class="badge-int"><i style="background:${latest.intensity.hex}"></i>${latest.intensity.label} · ${d.regionLevel ? monthLabel(latest.month) : dateLabel(latest.date)}</span>${chip('historical')}` : ''}
        ${typical?.intensity ? `<span class="badge-int"><i style="background:${typical.intensity.hex}"></i>Typically ${typical.intensity.label.toLowerCase()} today</span>${chip('estimate')}` : ''}
      </div></div>
    <nav class="pill-nav" aria-label="Destinations">${data.destinations.map(x => `<a href="destination.html?id=${x.id}" ${x.id === d.id ? 'aria-current="page"' : ''}>${esc(x.short)}</a>`).join('')}</nav>
  </div>`;

main.innerHTML = `
  <div class="kpis">
    ${latest ? kpi(d.regionLevel ? 'Latest month vs. history' : 'Latest recorded day', `${intensitySwatch(latest)}${latest.intensity.label}`,
      d.regionLevel ? `${fmt(latest.nights)} overnight stays in ${monthLabel(latest.month)} · ${pct(latest.pct)} percentile of months`
      : `${fmt(latest.nights)} overnight stays on ${dateLabel(latest.date)} · ${pct(latest.pct)} percentile of days since 2023${latest.partial?.length ? ` · excludes ${latest.partial.join(', ')}` : ''}`, 'historical')
      : kpi('Latest recorded day', '—', 'No daily statistics for this area', 'unavailable')}
    ${typical ? kpi('Typical for today', `${intensitySwatch(typical)}${typical.intensity.label}`, `≈ ${fmt(typical.nights)} overnight stays on this date in ${typical.years.join(', ')} (range ${fmt(typical.min)}–${fmt(typical.max)}). Seasonal average, not today's count.`, 'estimate')
      : kpi('Typical for today', '—', 'Needs daily history', 'unavailable')}
    ${sum ? kpi(`Overnight stays, ${monthLabel(sum.month)}`, fmt(sum.nights), `<span class="${deltaClass(sum.nightsYoY)}">${signedPct(sum.nightsYoY)}</span> vs. same month last year · ${fmt(sum.arrivals)} arrivals`, 'historical') : ''}
    ${sum ? kpi('Last 12 months', fmtCompact(sum.rolling12), `overnight stays · <span class="${deltaClass(sum.rolling12YoY)}">${signedPct(sum.rolling12YoY)}</span> vs. previous 12 months`, 'historical') : ''}
    ${util != null ? kpi('Bed utilisation (12 mo)', pct(util), `overnight stays ÷ (${fmt(beds.beds)} bedplaces × 365). Own calculation; not SURS's occupancy rate.`, 'estimate') : ''}
    ${sum ? kpi('Foreign guests', pct(sum.foreignShare), `of overnight stays in ${monthLabel(sum.month)} · average stay ${fmt(sum.avgStay, 1)} nights`, 'historical') : ''}
  </div>

  <h2 class="section-title">Right now</h2>
  <div class="three">
    <div class="card" id="wx-card"><div class="card-head"><h3>Weather</h3><span id="wx-chip">${chip('live')}</span></div><div id="wx-live" class="loading">Fetching live weather…</div>
      ${wx ? `<p class="small" style="margin-top:.6rem">${chip('snapshot')} ARSO station <b>${esc(wx.name)}</b> (${fmt(wx.distanceKm, 1)} km, ${fmt(wx.alt)} m): <b>${fmt(wx.t)} °C</b>${wx.rh != null ? `, humidity ${fmt(wx.rh)}%` : ''}${wx.sky ? `, ${esc(wx.sky)}` : ''} · valid ${esc(wx.valid)}</p>` : ''}</div>
    <div class="card"><div class="card-head"><h3>Parking availability</h3>${live.length ? chip('snapshot') : chip('unavailable')}</div>${liveParkingHtml()}</div>
    <div class="card"><div class="card-head"><h3>Visitors on site</h3>${chip('unavailable')}</div>
      <p class="small">No openly licensed real-time visitor count exists for ${esc(d.name)}. Official statistics cover <b>overnight guests</b> only, about a week behind (daily) or 5–6 weeks behind (monthly). Day visitors are not counted anywhere openly.</p>
      ${(d.external ?? []).map(x => `<p class="small"><a href="${x.url}" target="_blank" rel="noopener">${esc(x.label)} ↗</a><br><span class="faint">External; its terms do not allow reuse, so it is not shown here.</span></p>`).join('')}
    </div>
  </div>

  ${m ? `
  <h2 class="section-title">Visitor trends ${chip('historical')}</h2>
  <div class="card">
    <div class="card-head"><div><h3>Monthly ${d.regionLevel ? '' : 'registered '}guests</h3><p class="small muted">${esc(m.source)}</p></div>
      <div class="seg" role="group" aria-label="Measure"><button type="button" data-measure="nights" aria-pressed="true">Overnight stays</button><button type="button" data-measure="arrivals" aria-pressed="false">Arrivals</button></div></div>
    <div class="chart tall"><canvas id="c-trend"></canvas></div><div id="t-trend"></div>
  </div>
  <div class="two" style="margin-top:1rem">
    <div class="card"><div class="card-head"><div><h3>Seasonal comparison by year</h3><p class="small muted">Overnight stays per month; latest year highlighted</p></div></div><div class="chart"><canvas id="c-season"></canvas></div><div id="t-season"></div></div>
    <div class="card"><div class="card-head"><div><h3>Change vs. same month a year earlier</h3><p class="small muted">Overnight stays, last 12 published months</p></div></div><div class="chart"><canvas id="c-yoy"></canvas></div></div>
  </div>` : `<div class="card">${chip('unavailable')} No monthly statistics available.</div>`}

  ${ds ? `
  <h2 class="section-title">Daily flow ${chip('historical')} <span class="small muted">SURS experimental daily statistics</span></h2>
  <div class="two">
    <div class="card"><div class="card-head"><div><h3>Overnight stays per day, last 120 days</h3><p class="small muted">Compared with the same dates one year earlier${ds.partial.length ? ` · excludes ${ds.partial.join(', ')} (not in the daily table)` : ''}</p></div></div><div class="chart"><canvas id="c-daily"></canvas></div></div>
    <div class="card"><div class="card-head"><div><h3>Busiest days of the week</h3><p class="small muted">Average overnight stays by weekday, last 365 recorded days</p></div></div><div class="chart"><canvas id="c-dow"></canvas></div></div>
  </div>` : ''}

  <div class="two" style="margin-top:1rem">
    <div class="card"><div class="card-head"><div><h3>Where guests come from</h3><p class="small muted" id="cty-note"></p></div>${chip('historical')}</div><div class="chart"><canvas id="c-cty"></canvas></div><div id="t-cty"></div></div>
    <div class="card"><div class="card-head"><div><h3>Weather and visitors</h3><p class="small muted">Open-Meteo ERA5 reanalysis at ${esc(d.weatherPoint.label)} vs. SURS guests</p></div>${chip('historical')}</div><div id="wx-corr"></div><div class="chart short"><canvas id="c-wx"></canvas></div></div>
  </div>

  <h2 class="section-title">Parking and traffic</h2>
  <div class="two">
    <div class="card"><div class="card-head"><div><h3>Mapped car parks (OpenStreetMap)</h3><p class="small muted">Supply, not occupancy · search area around ${esc(d.name)}</p></div>${osmSum ? chip(data.osm.stale ? 'stale' : 'historical', 'OSM') : chip('unavailable')}</div>
      ${osmSum && osmSum.lots ? `<p class="small"><b>${fmt(osmSum.lots)}</b> public car parks mapped · <b>${fmt(osmSum.withCapacity)}</b> have a capacity tag (together <b>${fmt(osmSum.taggedCapacity)}</b> spaces) · <b>${fmt(osmSum.paid)}</b> tagged as paid.</p>
        ${osmSum.withCapacity < osmSum.lots / 2 ? `<p class="notice small">Most car parks here have no capacity in OpenStreetMap, so total supply is unknown. Adding <code>capacity=*</code> tags on OSM would improve this for everyone.</p>` : ''}
        <div id="osm-map" style="height:260px;border-radius:8px;margin:.6rem 0"></div>
        ${tableView(['Car park', 'Capacity', 'Fee'], osm.slice().sort((a, b) => (b.capacity ?? -1) - (a.capacity ?? -1)).slice(0, 60).map(p => [`<a href="https://www.openstreetmap.org/${p.id}" target="_blank" rel="noopener">${esc(p.name ?? 'Unnamed')}</a>`, p.capacity ?? '—', esc(p.fee ?? '—')]))}`
      : `<p class="small">${d.regionLevel ? 'Region-level view: see the individual destinations for parking.' : 'No OSM data loaded.'}</p>`}
    </div>
    <div class="card"><div class="card-head"><div><h3>Road traffic — annual average daily traffic</h3><p class="small muted">DRSI counting sites ${data.pldp ? `(${data.pldp.year})` : ''} whose road section names match this area</p></div>${pldp.length ? chip('historical') : chip('unavailable')}</div>
      ${pldp.length ? `<div class="table-scroll" style="max-height:330px"><table><thead><tr><th>Counting site / road section</th><th class="r">Vehicles / day</th></tr></thead><tbody>
        ${pldp.slice().sort((a, b) => (a.motorway - b.motorway) || b.pldp - a.pldp).slice(0, 14).map(p => `<tr><td>${esc(p.site)}${p.motorway ? ' <span class="tiny faint">motorway — mostly through-traffic</span>' : ''}</td><td class="r num">${fmt(p.pldp)}</td></tr>`).join('')}</tbody></table></div>
        <p class="tiny faint">PLDP = average vehicles per day over the whole year in both directions. It shows road load, not today's congestion. <a href="${data.pldp.dataset}" target="_blank" rel="noopener">Dataset</a></p>`
      : `<p class="small">${d.regionLevel ? 'See the individual destinations.' : 'No counting site matched.'}</p>`}
      <p class="notice small" style="margin-top:.6rem">${chip('unavailable')} <b>Live traffic</b> (DARS/DRSI DATEX II via the National Access Point, NCUP) needs a registered account, and promet.si did not respond to automated requests. Not integrated yet.</p>
    </div>
  </div>

  <h2 class="section-title">How residents feel ${chip('historical')}</h2>
  <div class="card"><div class="card-head"><div><h3 id="sent-title"></h3><p class="small muted" id="sent-note"></p></div></div><div class="chart short"><canvas id="c-sent"></canvas></div></div>

  <h2 class="section-title">What data exists for ${esc(d.name)}</h2>
  <div class="card"><table><thead><tr><th>Question</th><th>Status</th><th>Source / reason</th></tr></thead><tbody>${availabilityRows().map(r => `<tr><td>${r[0]}</td><td>${chip(r[1])}</td><td class="small">${r[2]}</td></tr>`).join('')}</tbody></table>
    <p class="small" style="margin-top:.6rem"><a href="sources.html">Full source catalogue, reliability ratings and limitations →</a></p></div>
  ${footer()}`;

function liveParkingHtml() {
  if (!live.length) return `<p class="small">No public occupancy feed for ${esc(d.name)}.${d.id === 'bled' || d.id === 'bohinj' ? ' Car parks are managed by the municipality and operators without an open data feed.' : ''}</p>`;
  return live.map(([k, s]) => {
    if (s.error) return `<p class="small">${chip('stale')} ${esc(s.label ?? k)}: ${esc(s.error)}</p>`;
    if (s.totals) return `<div class="value" style="font-size:1.5rem;font-weight:700">${fmt(s.totals.free)} <span class="small muted">of ${fmt(s.totals.capacity)} spaces free</span></div>
      <p class="small muted">${s.totals.reporting} LPT car parks reporting numbers, ${s.totals.noNumbers ?? 0} listed without numbers · publisher time ${esc(s.publisherTime)}</p>
      ${tableView(['Car park', 'Free', 'Spaces'], s.lots.map(l => [`${esc(l.name)} <span class="tiny faint">${esc(l.status)}</span>`, fmt(l.free), fmt(l.capacity)]))}`;
    if (s.free == null) return `<p class="small"><b>${esc(s.label.replace('TNP — ', ''))}</b>: ${chip('unavailable', 'No counter')}<br><span class="faint">${esc(s.note ?? '')}</span></p>`;
    return `<p class="small"><b>${esc(s.label.replace('TNP — ', ''))}</b>: <b>${s.free}</b> free spots${s.note ? `<br><span class="faint">${esc(s.note)}</span>` : ''}</p>`;
  }).join('') + `<p class="tiny faint">Captured ${dateTimeLabel(data.live.fetchedAt)} (${ageLabel(data.live.fetchedAt)})</p>`;
}

function availabilityRows() {
  return [
    ['Overnight guests per month', m ? 'historical' : 'unavailable', m ? 'SURS, monthly, about 6 weeks behind' : '—'],
    ['Overnight guests per day', ds ? 'historical' : 'unavailable', ds ? 'SURS experimental daily table, about 1 week behind' : d.regionLevel ? 'SURS publishes daily data by municipality, not by region' : 'Not covered by the daily table'],
    ['Day visitors (not staying overnight)', 'unavailable', 'No open source. Would need counters, ticketing or mobile-network data under licence.'],
    ['People on site right now', 'unavailable', d.id === 'bled' ? 'Turizem Bled ObiskoMeter exists but its terms do not allow reuse' : 'No public real-time counter'],
    ['Typical crowding for today', typical ? 'estimate' : 'unavailable', typical ? 'Average of the same dates in previous years (SURS daily)' : '—'],
    ['Parking occupancy', live.some(([, s]) => !s.error && (s.free != null || s.totals)) ? 'snapshot' : 'unavailable', live.length ? live.map(([, s]) => esc(s.label)).join('; ') : 'No open feed'],
    ['Parking supply', osmSum?.lots ? 'historical' : 'unavailable', osmSum?.lots ? 'OpenStreetMap (capacity often missing)' : '—'],
    ['Road traffic', pldp.length ? 'historical' : 'unavailable', pldp.length ? 'DRSI annual average daily traffic; live traffic not integrated (NCUP registration needed)' : '—'],
    ['Current weather', 'live', 'Open-Meteo in your browser; ARSO station snapshot as backup'],
  ];
}

// ---------- charts ----------
let trendChart;
function drawTrend(measure) {
  if (!m) return;
  const end = lastIndex(m[measure].total) + 1;
  const labels = m.months.slice(0, end).map(monthLabel);
  trendChart?.destroy();
  trendChart = new Chart(document.getElementById('c-trend'), {
    type: 'line',
    data: { labels, datasets: [
      { label: 'Foreign', data: m[measure].foreign.slice(0, end), borderColor: C.s2, backgroundColor: C.s2 },
      { label: 'Domestic', data: m[measure].domestic.slice(0, end), borderColor: C.s1, backgroundColor: C.s1 },
    ] },
    options: { scales: { y: yAxis(), x: xAxis() }, plugins: { tooltip: { callbacks: { label: tooltipNum, footer: items => `Total: ${fmt(items.reduce((a, x) => a + (x.parsed.y ?? 0), 0))}` } } } },
  });
  document.getElementById('t-trend').innerHTML = tableView(['Month', 'Domestic', 'Foreign', 'Total'], m.months.slice(0, end).map((mo, i) => [monthLabel(mo), fmt(m[measure].domestic[i]), fmt(m[measure].foreign[i]), fmt(m[measure].total[i])]).reverse());
}
document.querySelectorAll('[data-measure]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-measure]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  drawTrend(b.dataset.measure);
}));

if (m) {
  drawTrend('nights');
  // seasonal by year
  const years = [...new Set(m.months.map(x => x.slice(0, 4)))].filter(y => m.months.some((mo, i) => mo.startsWith(y) && m.nights.total[i] != null));
  const shown = years.slice(-5);
  const ramp = ['#b6d5f8', '#84b9f3', '#519ced', '#2370cd'];
  const byYear = y => Array.from({ length: 12 }, (_, k) => { const i = m.months.indexOf(`${y}M${String(k + 1).padStart(2, '0')}`); return i < 0 ? null : m.nights.total[i]; });
  new Chart(document.getElementById('c-season'), {
    type: 'line',
    data: { labels: Array.from({ length: 12 }, (_, k) => monthShort(k)), datasets: shown.map((y, j) => {
      const last = j === shown.length - 1;
      const col = last ? C.s2 : ramp[Math.max(0, ramp.length - (shown.length - 1) + j)];
      return { label: y + (y === '2020' || y === '2021' ? ' (COVID)' : ''), data: byYear(y), borderColor: col, backgroundColor: col, borderWidth: last ? 3 : 2, borderDash: (y === '2020' || y === '2021') ? [4, 4] : [] };
    }) },
    options: { scales: { y: yAxis(), x: xAxis() }, plugins: { tooltip: { callbacks: { label: tooltipNum } } } },
  });
  document.getElementById('t-season').innerHTML = tableView(['Month', ...shown], Array.from({ length: 12 }, (_, k) => [monthShort(k), ...shown.map(y => fmt(byYear(y)[k]))]));
  // yoy
  const e = lastIndex(m.nights.total);
  const idx = Array.from({ length: 12 }, (_, k) => e - 11 + k).filter(i => i - 12 >= 0);
  const yoy = idx.map(i => m.nights.total[i] != null && m.nights.total[i - 12] ? (m.nights.total[i] / m.nights.total[i - 12] - 1) * 100 : null);
  new Chart(document.getElementById('c-yoy'), {
    type: 'bar',
    data: { labels: idx.map(i => monthLabel(m.months[i])), datasets: [{ label: 'Change y/y', data: yoy.map(v => v == null ? null : +v.toFixed(1)), backgroundColor: yoy.map(v => v >= 0 ? C.s1 : '#ec4647'), barPercentage: 0.7 }] },
    options: { interaction: { mode: 'nearest', intersect: false, axis: 'x' }, scales: { y: { grid: { color: C.grid }, border: { display: false }, ticks: { callback: v => v + '%' } }, x: xAxis() }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.parsed.y > 0 ? '+' : ''}${c.parsed.y}% vs. ${monthLabel(m.months[idx[c.dataIndex] - 12])}` } } } },
  });
}

if (ds) {
  const e = lastIndex(ds.nights), s = Math.max(0, e - 119);
  const prev = i => { const t = new Date(ds.days[i] + 'T12:00:00Z'); t.setUTCFullYear(t.getUTCFullYear() - 1); const j = ds.days.indexOf(t.toISOString().slice(0, 10)); return j < 0 ? null : ds.nights[j]; };
  const range = Array.from({ length: e - s + 1 }, (_, k) => s + k);
  new Chart(document.getElementById('c-daily'), {
    type: 'line',
    data: { labels: range.map(i => dateLabel(ds.days[i]).replace(/ \d{4}$/, '')), datasets: [
      { label: 'This period', data: range.map(i => ds.nights[i]), borderColor: C.s1, backgroundColor: C.s1, tension: 0.1 },
      { label: 'One year earlier', data: range.map(prev), borderColor: '#9c9c96', backgroundColor: '#9c9c96', borderDash: [4, 4], borderWidth: 1.5, tension: 0.1 },
    ] },
    options: { scales: { y: yAxis(), x: xAxis({ ticks: { maxTicksLimit: 8, maxRotation: 0 } }) }, plugins: { tooltip: { callbacks: { label: tooltipNum } } } },
  });
  const dow = Array.from({ length: 7 }, () => []);
  for (let i = Math.max(0, e - 364); i <= e; i++) if (ds.nights[i] != null) dow[(new Date(ds.days[i] + 'T12:00:00Z').getUTCDay() + 6) % 7].push(ds.nights[i]);
  const avg = dow.map(a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  new Chart(document.getElementById('c-dow'), {
    type: 'bar',
    data: { labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], datasets: [{ label: 'Average overnight stays', data: avg.map(v => Math.round(v)), backgroundColor: C.s1, barPercentage: 0.6 }] },
    options: { interaction: { mode: 'nearest', axis: 'x', intersect: false }, scales: { y: yAxis(), x: xAxis() }, plugins: { legend: { display: false } } },
  });
}

// countries (sum across municipalities)
{
  const rows = new Map();
  for (const mu of d.municipalities) for (const r of data.countries?.countries?.[mu.code] ?? []) rows.set(r.name, (rows.get(r.name) ?? 0) + r.nights);
  const top = [...rows.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const domestic = (() => { if (!m) return null; const i = lastIndex(m.nights.total); let t = 0, dm = 0; for (let k = i - 11; k <= i; k++) { t += m.nights.total[k] ?? 0; dm += m.nights.domestic[k] ?? 0; } return t ? dm / t : null; })();
  if (top.length) {
    document.getElementById('cty-note').textContent = `Top foreign markets by overnight stays, ${monthLabel(data.countries.period[0])}–${monthLabel(data.countries.period[1])}. Domestic guests: ${pct(domestic)} of all stays.`;
    new Chart(document.getElementById('c-cty'), {
      type: 'bar',
      data: { labels: top.map(r => r[0]), datasets: [{ label: 'Overnight stays', data: top.map(r => r[1]), backgroundColor: C.s2, barThickness: 14 }] },
      options: { indexAxis: 'y', interaction: { mode: 'nearest', axis: 'y', intersect: false }, scales: { x: yAxis(), y: { grid: { display: false }, border: { display: false } } }, plugins: { legend: { display: false } } },
    });
    document.getElementById('t-cty').innerHTML = tableView(['Country', 'Overnight stays'], top.map(r => [esc(r[0]), fmt(r[1])]));
  } else document.getElementById('cty-note').innerHTML = d.regionLevel ? 'Country breakdown is shown for the individual destinations.' : 'Not available.';
}

// weather correlation
if (W && (ds || m)) {
  const el = document.getElementById('wx-corr');
  const notes = [];
  if (ds) {
    const map = new Map(W.days.map((t, i) => [t, i]));
    const pairs = ds.days.map((t, i) => [map.get(t), ds.nights[i], t]).filter(([j, v]) => j != null && v != null);
    // within-month deviations remove the seasonal cycle (summer is both warm and busy)
    const groups = new Map();
    for (const [j, v, t] of pairs) { const k = t.slice(0, 7); if (!groups.has(k)) groups.set(k, []); groups.get(k).push([W.tmean[j], W.precip[j], v]); }
    const dT = [], dP = [], dV = [], wet = [], dry = [];
    for (const g of groups.values()) {
      if (g.length < 20) continue;
      const mt = g.reduce((a, x) => a + x[0], 0) / g.length, mv = g.reduce((a, x) => a + x[2], 0) / g.length;
      for (const [t, p, v] of g) { dT.push(t - mt); dP.push(p); dV.push(mv ? v / mv - 1 : null); (p >= 5 ? wet : dry).push(mv ? v / mv - 1 : 0); }
    }
    const raw = pearson(pairs.map(([j]) => W.tmean[j]), pairs.map(([, v]) => v));
    const within = pearson(dT, dV);
    const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    const wetEff = wet.length > 10 ? mean(wet) - mean(dry) : null;
    notes.push(`<p class="small"><b>Temperature vs. daily overnight stays:</b> r = ${fmt(raw.r, 2)} (n = ${fmt(raw.n)} days). Most of this is the season itself: summer is both warm and busy.</p>
      <p class="small"><b>Within the same month</b> (seasonal cycle removed): r = ${fmt(within.r, 2)} for warmer-than-usual days. ${wetEff != null ? `Days with ≥5 mm rain had <b>${signedPct(wetEff)}</b> overnight stays vs. that month's average (${wet.length} wet days).` : ''}</p>
      <p class="tiny faint">Overnight stays are mostly booked in advance, so same-day weather affects them less than it affects day visitors, whom no open data counts. Correlation is not causation.</p>`);
  }
  el.innerHTML = notes.join('');
  // monthly scatter: mean temperature vs overnight stays
  if (m) {
    const byMonth = new Map();
    W.days.forEach((t, i) => { const k = `${t.slice(0, 4)}M${t.slice(5, 7)}`; if (!byMonth.has(k)) byMonth.set(k, []); if (W.tmean[i] != null) byMonth.get(k).push(W.tmean[i]); });
    const pts = m.months.map((mo, i) => { const a = byMonth.get(mo); return a?.length > 25 && m.nights.total[i] != null && !/^202[01]/.test(mo) ? { x: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1), y: m.nights.total[i], mo } : null; }).filter(Boolean);
    new Chart(document.getElementById('c-wx'), {
      type: 'scatter',
      data: { datasets: [{ label: 'Months 2022–present', data: pts, backgroundColor: 'rgba(37,125,224,.75)', borderColor: '#fff', borderWidth: 1.5, pointRadius: 5, pointHoverRadius: 7 }] },
      options: { interaction: { mode: 'nearest', intersect: true }, scales: { x: { title: { display: true, text: 'Monthly mean temperature (°C)' }, grid: { color: C.grid } }, y: { ...yAxis(), title: { display: true, text: 'Overnight stays' } } },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${monthLabel(c.raw.mo)}: ${c.raw.x} °C, ${fmt(c.raw.y)} overnight stays` } } } },
    });
  }
} else document.getElementById('wx-corr').innerHTML = `<p class="small">${chip('unavailable')} Weather history not loaded.</p>`;

// residents' sentiment
if (data.sentiment) {
  const reg = data.sentiment.regions[d.region], si = data.sentiment.regions['0'];
  document.getElementById('sent-title').textContent = `"There are too many tourists in my municipality" — ${reg?.name ?? 'region'} vs. Slovenia`;
  document.getElementById('sent-note').innerHTML = `SURS experimental survey, ${data.sentiment.year}. Regional level: ${esc(reg?.name)} statistical region, which contains ${esc(d.name)}.`;
  const keys = ['Strongly agree', 'Agree', 'Neutral', 'Disagree', 'Strongly disagree', 'Tourism is not important', 'No opinion'];
  const cols = ['#0e3d7e', '#2370cd', '#cfccc3', '#f18a59', '#c4511a', '#e8e6e0', '#f3f2ee'];
  new Chart(document.getElementById('c-sent'), {
    type: 'bar',
    data: { labels: [reg?.name, 'Slovenia'], datasets: keys.map((k, i) => ({ label: k, data: [reg?.answers?.[k], si?.answers?.[k]], backgroundColor: cols[i], borderColor: '#fff', borderWidth: { right: 2 }, borderSkipped: false, borderRadius: 0, barThickness: 26 })) },
    options: { indexAxis: 'y', interaction: { mode: 'nearest', axis: 'y', intersect: true }, scales: { x: { stacked: true, max: 100, grid: { color: C.grid }, ticks: { callback: v => v + '%' } }, y: { stacked: true, grid: { display: false } } },
      plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.x}%` } } } },
  });
}

// OSM mini map
if (osm.length && document.getElementById('osm-map')) {
  const mm = L.map('osm-map', { scrollWheelZoom: false });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(mm);
  const pts = osm.map(p => L.circleMarker([p.lat, p.lon], { radius: p.capacity ? Math.min(10, 3 + Math.sqrt(p.capacity) / 3) : 3, color: '#0f4a96', weight: 1.5, fillColor: p.fee === 'yes' ? '#f47230' : '#ffffff', fillOpacity: .9 })
    .bindPopup(`<b>${esc(p.name ?? 'Car park')}</b><br>Capacity: ${p.capacity ?? 'not tagged'} · Fee: ${esc(p.fee ?? 'unknown')}`));
  const g = L.featureGroup(pts).addTo(mm);
  for (const [, s] of live) if (s.lat && s.free != null) L.marker([s.lat, s.lon]).bindPopup(`${esc(s.label)}: ${s.free ?? '—'} free`).addTo(mm);
  mm.fitBounds(g.getBounds().pad(0.1));
  mm.getContainer().insertAdjacentHTML('afterend', '<p class="tiny faint">Orange fill = tagged as paid · white = free or unknown · size = tagged capacity</p>');
}

// live weather
liveWeather([d]).then(w => {
  const x = w[d.id], c = wmo(x.weather_code);
  document.getElementById('wx-live').innerHTML = `<div style="font-size:1.7rem;font-weight:700">${c.icon} ${fmt(x.temperature_2m, 1)} °C</div><p class="small">${c.text} · wind ${fmt(x.wind_speed_10m)} km/h · precipitation ${fmt(x.precipitation, 1)} mm</p><p class="tiny faint">Open-Meteo model for ${esc(d.weatherPoint.label)} (${fmt(x.elevation)} m), model time ${esc(x.time)} · fetched ${ageLabel(x.fetchedAt)}</p>`;
}).catch(() => {
  document.getElementById('wx-chip').innerHTML = chip('unavailable');
  document.getElementById('wx-live').innerHTML = '<p class="small">Live weather could not be loaded in your browser. The ARSO snapshot below is the fallback.</p>';
});
