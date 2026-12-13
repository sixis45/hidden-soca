import { loadAll, monthlyFor, latestDayIntensity, seasonalBaseline, latestMonthIntensity, monthSummary, INTENSITY, lastIndex, sourceStatus } from './data.js';
import { header, footer, setUpdated, chip, fmt, fmtCompact, signedPct, deltaClass, dateLabel, monthLabel, dateTimeLabel, ageLabel, esc, provenanceLegend, wmo, pct } from './ui.js';
import { liveWeather } from './weather.js';
import { setup, C, yAxis, xAxis, tooltipNum, tableView } from './charts.js';

document.getElementById('header').innerHTML = header('map');
document.getElementById('footer').innerHTML = footer();
document.getElementById('prov-legend').innerHTML = provenanceLegend();
setup();

const data = await loadAll().catch(e => { document.getElementById('dest-list').innerHTML = `<p class="err">Could not load data: ${esc(e.message)}</p>`; throw e; });
setUpdated(data.status);
const D = data.destinations;
let basis = 'latest';
let weather = null, weatherErr = null;

// ---------- map ----------
const map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.25 }).fitBounds([[45.62, 13.45], [46.55, 14.65]]);
L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 19, subdomains: 'abcd', attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/attributions">CARTO</a>' }).addTo(map);
map.on('focus', () => map.scrollWheelZoom.enable());
const destLayer = L.layerGroup().addTo(map);
const parkingLayer = L.layerGroup();
const liveLayer = L.layerGroup().addTo(map);

function intensityFor(d) {
  if (d.regionLevel) return { ...latestMonthIntensity(d, data), regionMonthly: true };
  return basis === 'latest' ? latestDayIntensity(d, data) : seasonalBaseline(d, data);
}
function intensityText(d, it) {
  if (!it) return `${chip('unavailable')} no daily data`;
  if (it.regionMonthly) return `${chip('historical')} ${it.intensity.label} for a ${monthLabel(it.month)} (vs. months since 2019)`;
  if (it.kind === 'estimate') return `${chip('estimate')} ${it.intensity.label} — typical ≈ ${fmt(it.nights)} overnight stays on this date (${it.years.join(', ')} average)`;
  return `${chip('historical')} ${it.intensity.label} on ${dateLabel(it.date)} — ${fmt(it.nights)} overnight stays`;
}

function renderMap() {
  destLayer.clearLayers();
  for (const d of D) {
    const it = intensityFor(d);
    const color = it?.intensity?.hex ?? '#cfccc3';
    const s = monthSummary(d, data);
    const k = innerWidth < 700 ? 0.6 : 1;
    const radius = d.regionLevel ? 34 : (8 + Math.min(14, Math.sqrt((s?.rolling12 ?? 0) / 5000))) * k;
    const m = d.regionLevel
      ? L.circle([d.lat, d.lon], { radius: 26000, color, weight: 1.5, dashArray: '6 6', fill: true, fillOpacity: 0.04 })
      : L.circleMarker([d.lat, d.lon], { radius, color: '#fff', weight: 2, fillColor: color, fillOpacity: 0.92 });
    if (!d.regionLevel) L.circleMarker([d.lat, d.lon], { radius: radius + 7, stroke: false, fillColor: color, fillOpacity: 0.18, interactive: false }).addTo(destLayer);
    m.bindTooltip(d.short, { permanent: !d.regionLevel, direction: 'right', offset: [radius + 4, 0], className: 'dest-label' });
    m.bindPopup(() => popupHtml(d, it, s), { maxWidth: 300 });
    m.addTo(destLayer);
  }
  const lg = document.getElementById('map-legend');
  lg.innerHTML = `<b class="small">${basis === 'latest' ? 'Latest recorded day vs. own history' : 'Typical for today (estimate)'}</b>` +
    INTENSITY.map(i => `<span><span class="swatch" style="background:${i.hex}"></span>${i.label}</span>`).join('') +
    `<span><span class="swatch" style="background:#cfccc3"></span>No data</span><span class="faint">Bubble size: overnight stays, last 12 months</span>`;
  document.getElementById('basis-note').innerHTML = basis === 'latest'
    ? 'Colour = the most recent day in SURS\'s experimental daily statistics, ranked against that destination\'s own days since 2023. About one week behind, overnight guests only.'
    : 'Colour = average overnight stays on today\'s calendar date in previous years. A seasonal expectation, <b>not</b> a measurement of today.';
}
function popupHtml(d, it, s) {
  const w = weather?.[d.id];
  return `<h3>${esc(d.name)}</h3>
    <div class="small">${intensityText(d, it)}</div>
    ${s ? `<p class="small">${chip('historical')} ${monthLabel(s.month)}: <b>${fmt(s.nights)}</b> overnight stays (<span class="${deltaClass(s.nightsYoY)}">${signedPct(s.nightsYoY)}</span> y/y)</p>` : ''}
    ${w ? `<p class="small">${chip('live')} ${wmo(w.weather_code).icon} ${fmt(w.temperature_2m, 1)} °C, ${wmo(w.weather_code).text}</p>` : ''}
    <a href="destination.html?id=${d.id}">Open ${esc(d.name)} →</a>`;
}

function renderParkingLayer() {
  parkingLayer.clearLayers();
  if (!data.osm) return;
  const seen = new Set();
  for (const lots of Object.values(data.osm.lots)) for (const p of lots) {
    if (seen.has(p.id)) continue; seen.add(p.id);
    L.circleMarker([p.lat, p.lon], { radius: p.capacity ? Math.min(9, 2.5 + Math.sqrt(p.capacity) / 3) : 2.5, color: '#33332f', weight: 1, fillColor: '#ffffff', fillOpacity: 0.9 })
      .bindPopup(`<b>${esc(p.name ?? 'Car park')}</b><br>${chip('historical', 'OSM mapped')}<br>Capacity: ${p.capacity ?? 'not tagged'}<br>Fee: ${esc(p.fee ?? 'unknown')}<br><a href="https://www.openstreetmap.org/${p.id}" target="_blank" rel="noopener">View / edit on OSM</a>`)
      .addTo(parkingLayer);
  }
}
function renderLiveLayer() {
  liveLayer.clearLayers();
  for (const [id, s] of Object.entries(data.live?.sources ?? {})) {
    if (!s.lat || s.error || s.free == null) continue;
    const icon = L.divIcon({ className: '', html: `<div style="background:#fff;border:2px solid #0b5e6b;border-radius:6px;padding:1px 5px;font:700 12px/1.3 sans-serif;color:#0b5e6b;white-space:nowrap">P ${s.free}</div>`, iconSize: null });
    L.marker([s.lat, s.lon], { icon, title: s.label }).bindPopup(`<b>${esc(s.label)}</b><br>${chip('snapshot')} <b>${s.free}</b> free spots<br><span class="tiny">${esc(s.note ?? '')}</span><br><span class="tiny faint">Captured ${dateTimeLabel(data.live.fetchedAt)}</span><br><a href="${s.url}" target="_blank" rel="noopener">Source: TNP</a>`).addTo(liveLayer);
  }
}

document.querySelectorAll('[data-basis]').forEach(b => b.addEventListener('click', () => {
  basis = b.dataset.basis;
  document.querySelectorAll('[data-basis]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  renderMap(); renderList();
}));
document.getElementById('toggle-parking').addEventListener('change', e => { if (e.target.checked) { renderParkingLayer(); parkingLayer.addTo(map); } else map.removeLayer(parkingLayer); });
document.getElementById('toggle-live').addEventListener('change', e => e.target.checked ? liveLayer.addTo(map) : map.removeLayer(liveLayer));

// ---------- list ----------
function renderList() {
  const el = document.getElementById('dest-list');
  el.innerHTML = D.map(d => {
    const it = intensityFor(d);
    const s = monthSummary(d, data);
    const w = weather?.[d.id];
    const live = Object.values(data.live?.sources ?? {}).filter(x => x.dest === d.id && !x.error);
    const wx = w ? `<span class="wx" title="Open-Meteo, fetched ${dateTimeLabel(w.fetchedAt)}">${wmo(w.weather_code).icon} <b>${fmt(w.temperature_2m, 1)}°C</b> ${chip('live')}</span>`
      : data.arso?.nearest?.[d.id]?.t != null ? `<span class="wx">${fmt(data.arso.nearest[d.id].t)}°C at ${esc(data.arso.nearest[d.id].name)} ${chip('snapshot')}</span>` : '';
    return `<a class="card dest" style="--dest-color:${it?.intensity?.hex ?? '#cfccc3'}" href="destination.html?id=${d.id}">
      <div class="dest-name"><span class="swatch" style="background:${it?.intensity?.hex ?? '#cfccc3'}"></span>${esc(d.name)}</div>
      <div class="dest-int">${it?.intensity ? `<b>${it.intensity.label}</b>${it.kind === 'estimate' ? 'estimate' : it.regionMonthly ? monthLabel(it.month) : dateLabel(it.date)}` : '<b>—</b>no daily data'}</div>
      <div class="dest-meta">
        ${s ? `<span>${monthLabel(s.month)}: <b class="num">${fmtCompact(s.nights)}</b> nights <span class="${deltaClass(s.nightsYoY)}">${signedPct(s.nightsYoY)}</span></span><span>12 mo: <b class="num">${fmtCompact(s.rolling12)}</b></span>` : ''}
        ${wx}
        ${live.filter(x => !x.unavailable).map(x => x.free != null ? `<span>P ${esc(x.label.replace(/^TNP — /, ''))}: <b>${x.free}</b> free ${chip('snapshot')}</span>` : x.totals ? `<span>LPT: <b>${fmt(x.totals.free)}</b> / ${fmt(x.totals.capacity)} free ${chip('snapshot')}</span>` : '').join('')}
      </div>
      ${sparkline(d)}
      ${it?.pct != null ? `<div class="bar" title="Percentile within own history: ${pct(it.pct)}"><i style="width:${Math.max(3, it.pct * 100)}%;background:${it.intensity.hex}"></i></div>` : ''}
    </a>`;
  }).join('');
}

function sparkline(d) {
  const m = monthlyFor(d, data); if (!m) return '';
  const e = lastIndex(m.nights.total), s0 = Math.max(0, e - 24);
  const v = m.nights.total.slice(s0, e + 1);
  const max = Math.max(...v.filter(x => x != null)), W = 300, H = 34;
  const pts = v.map((y, i) => y == null ? null : [i / (v.length - 1) * W, H - 3 - (y / max) * (H - 6)]).filter(Boolean);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
  const last = pts.at(-1);
  return `<div class="spark" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${path} L${W},${H} L0,${H} Z" fill="rgba(37,125,224,.10)"/><path d="${path}" fill="none" stroke="#257de0" stroke-width="1.6" vector-effect="non-scaling-stroke"/><circle cx="${last[0]}" cy="${last[1]}" r="2.6" fill="#f47230"/></svg><span class="tiny faint">${monthLabel(m.months[s0])} – ${monthLabel(m.months[e])}</span></div>`;
}

function renderHeroStats() {
  const nat = data.monthly?.series?.['0'];
  const i = nat ? lastIndex(nat.nights.total) : -1;
  const yoy = i >= 12 && nat.nights.total[i - 12] ? nat.nights.total[i] / nat.nights.total[i - 12] - 1 : null;
  const ranked = D.filter(d => !d.regionLevel).map(d => ({ d, it: latestDayIntensity(d, data) })).filter(x => x.it).sort((a, b) => b.it.pct - a.it.pct);
  const top = ranked[0];
  const lpt = data.live?.sources?.lpt;
  const st = Object.values(data.status?.sources ?? {});
  document.getElementById('hero-stats').innerHTML = [
    nat ? `<div class="hstat"><div class="k"><span>Overnight stays in Slovenia, ${monthLabel(data.monthly.months[i])}</span>${chip('historical')}</div><div class="v">${fmtCompact(nat.nights.total[i])}</div><div class="s"><span class="${deltaClass(yoy)}">${signedPct(yoy)}</span> vs. a year earlier</div></div>` : '',
    top ? `<div class="hstat"><div class="k"><span>Busiest vs. its own norm</span>${chip('historical')}</div><div class="v">${esc(top.d.name)}</div><div class="s">${top.it.intensity.label} on ${dateLabel(top.it.date)} · ${pct(top.it.pct)} percentile</div></div>` : '',
    lpt?.totals ? `<div class="hstat"><div class="k"><span>Free spaces, Ljubljana LPT car parks</span>${chip('snapshot')}</div><div class="v">${fmt(lpt.totals.free)}</div><div class="s">of ${fmt(lpt.totals.capacity)} · captured ${ageLabel(data.live.fetchedAt)}</div></div>` : '',
    `<div class="hstat"><div class="k"><span>Data sources online</span></div><div class="v">${st.filter(x => x.ok).length}<span style="font-size:1rem;opacity:.7"> / ${st.length}</span></div><div class="s"><a href="sources.html">Reliability and limitations →</a></div></div>`,
  ].join('');
}

// ---------- live parking cards ----------
function renderLiveParking() {
  const el = document.getElementById('live-parking');
  const L_ = data.live;
  if (!L_) { el.innerHTML = `<div class="card">${chip('unavailable')} Parking snapshot not available.</div>`; return; }
  document.getElementById('live-chip').innerHTML = `${chip('snapshot')} <span class="small muted">captured ${dateTimeLabel(L_.fetchedAt)} (${ageLabel(L_.fetchedAt)})</span>`;
  const cards = [];
  const lpt = L_.sources.lpt;
  if (lpt?.lots) {
    const top = lpt.lots.filter(l => l.capacity).sort((a, b) => b.capacity - a.capacity).slice(0, 8);
    cards.push(`<div class="card"><div class="card-head"><div><h3>Ljubljana — LPT car parks</h3><p class="small muted">Publisher time ${esc(lpt.publisherTime ?? '?')} · ${lpt.totals.reporting} car parks reporting numbers · ${lpt.totals.noNumbers ?? 0} listed without numbers</p></div></div>
      <div class="kpi" style="padding:0"><div class="value">${fmt(lpt.totals.free)} <span class="small muted">of ${fmt(lpt.totals.capacity)} free</span></div></div>
      <table style="margin-top:.4rem"><thead><tr><th>Car park</th><th class="r">Free</th><th class="r">Spaces</th></tr></thead><tbody>${top.map(l => `<tr><td>${esc(l.name)} <span class="tiny faint">${esc(l.status)}</span></td><td class="r num">${fmt(l.free)}</td><td class="r num">${fmt(l.capacity)}</td></tr>`).join('')}</tbody></table>
      <p class="tiny faint"><a href="${lpt.url}" target="_blank" rel="noopener">Source: JP LPT</a> · daily-user spaces only</p></div>`);
  } else if (lpt) cards.push(`<div class="card"><h3>Ljubljana — LPT</h3>${chip('stale')} <span class="small">${esc(lpt.error)}</span></div>`);
  const tnp = Object.entries(L_.sources).filter(([k]) => k.startsWith('tnp'));
  cards.push(`<div class="card"><div class="card-head"><div><h3>Triglav National Park car parks</h3><p class="small muted">Free spots reported by TNP's counters</p></div></div>
    <table><tbody>${tnp.map(([, s]) => `<tr><td>${esc(s.label.replace('TNP — ', ''))}<div class="tiny faint">${esc(s.note ?? s.error ?? '')}</div></td><td class="r num">${s.free != null ? `<b>${s.free}</b> free` : chip('unavailable', 'No counter')}</td></tr>`).join('')}</tbody></table>
    <p class="tiny faint"><a href="https://www.tnp.si/en/visiting-park/latest/" target="_blank" rel="noopener">Source: TNP</a></p></div>`);
  cards.push(`<div class="card"><div class="card-head"><div><h3>Bled, Bohinj, Postojna, Kobarid, Tolmin</h3></div>${chip('unavailable')}</div>
    <p class="small">No open, machine-readable car-park occupancy feed exists for these destinations. Bled publishes its own visitor indicator, the <a href="https://www.bled.si/obiskometer/" target="_blank" rel="noopener">ObiskoMeter</a>, but its terms do not allow reuse, so it is linked rather than copied.</p>
    <p class="small muted">Mapped car parks (supply, not occupancy) are shown on each destination page from OpenStreetMap.</p></div>`);
  el.innerHTML = cards.join('');
}

// ---------- national charts ----------
function renderNational() {
  const es = data.eurostat?.datasets?.national;
  if (!es) return;
  const n = data.monthly?.series?.['0'];
  const months = data.monthly?.months ?? [];
  // last 36 months from SURS (more recent than Eurostat)
  const take = 36, from = Math.max(0, lastIndex(n.nights.total) - take + 1), to = lastIndex(n.nights.total) + 1;
  const labels = months.slice(from, to).map(m => monthLabel(m));
  new Chart(document.getElementById('chart-national'), {
    type: 'line',
    data: { labels, datasets: [
      { label: 'Foreign guests', data: n.nights.foreign.slice(from, to), borderColor: C.s2, backgroundColor: C.s2 },
      { label: 'Domestic guests', data: n.nights.domestic.slice(from, to), borderColor: C.s1, backgroundColor: C.s1 },
    ] },
    options: { scales: { y: yAxis(), x: xAxis() }, plugins: { tooltip: { callbacks: { label: tooltipNum } } } },
  });
  const esLast = es.months[lastIndex(es.nights)];
  document.getElementById('nat-note').innerHTML = `SURS 2164466S, ${monthLabel(months[from])}–${monthLabel(months[to - 1])}. Eurostat (tour_occ_nim) has the same series to ${esLast.replace('-', ' ')}.`;

  const rows = D.map(d => {
    const m = monthlyFor(d, data); if (!m) return null;
    const i = lastIndex(m.nights.total); let tot = 0, peak = 0;
    for (let k = i - 11; k <= i; k++) { const v = m.nights.total[k] ?? 0; tot += v; if (/M0[78]$/.test(m.months[k])) peak += v; }
    return { name: d.name, share: tot ? peak / tot : null };
  }).filter(Boolean).sort((a, b) => b.share - a.share);
  new Chart(document.getElementById('chart-season'), {
    type: 'bar',
    data: { labels: rows.map(r => r.name), datasets: [{ label: 'Share in Jul–Aug', data: rows.map(r => +(r.share * 100).toFixed(1)), backgroundColor: C.s1, barThickness: 16 }] },
    options: { indexAxis: 'y', interaction: { mode: 'nearest', axis: 'y', intersect: false }, scales: { x: { ...yAxis({ max: 60 }), ticks: { callback: v => v + '%' } }, y: { grid: { display: false }, border: { display: false } } },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.parsed.x}% of 12-month overnight stays in Jul–Aug` } } } },
  });
  document.getElementById('chart-season').closest('.card').insertAdjacentHTML('beforeend', tableView(['Destination', 'Jul–Aug share'], rows.map(r => [esc(r.name), pct(r.share, 1)])));
}

renderHeroStats(); renderMap(); renderList(); renderLiveParking(); renderLiveLayer(); renderNational();
liveWeather(D).then(w => { weather = w; renderList(); }).catch(e => { weatherErr = e; console.warn('Live weather unavailable', e); renderList(); });
