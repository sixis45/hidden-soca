// Data loading and derived metrics. Everything here is computed from the JSON
// files written by the pipeline; nothing is invented. Estimates are flagged.

const cache = new Map();
export async function load(name) {
  if (!cache.has(name)) cache.set(name, fetch(`${name}`, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`); return r.json(); }));
  return cache.get(name);
}
export const loadOptional = name => load(name).catch(() => null);

export async function loadAll() {
  const [cfg, status, monthly, daily, capacity, regions, countries, live, osm, arso, sentiment, eurostat, pldp] = await Promise.all([
    load('config/destinations.json'), loadOptional('data/status.json'), loadOptional('data/surs-monthly.json'), loadOptional('data/surs-daily.json'),
    loadOptional('data/surs-capacity.json'), loadOptional('data/surs-regions.json'), loadOptional('data/surs-countries.json'), loadOptional('data/live-parking.json'),
    loadOptional('data/osm-parking.json'), loadOptional('data/arso-now.json'), loadOptional('data/surs-sentiment.json'), loadOptional('data/eurostat.json'), loadOptional('data/traffic-pldp.json'),
  ]);
  return { destinations: cfg.destinations, status, monthly, daily, capacity, regions, countries, live, osm, arso, sentiment, eurostat, pldp };
}

const sumSeries = arrs => arrs[0].map((_, i) => {
  let s = 0;
  for (const a of arrs) { if (a[i] == null) return null; s += a[i]; }
  return s;
});

// Monthly series for a destination: sum of its municipalities, or the region for region-level destinations.
export function monthlyFor(d, data) {
  if (d.regionLevel) {
    const r = data.regions?.series?.[d.region];
    if (!r) return null;
    return { months: data.regions.months, arrivals: r.arrivals, nights: r.nights, source: `SURS table 2164439S — ${data.regions.names[d.region]} statistical region` };
  }
  if (!data.monthly) return null;
  const s = d.municipalities.map(m => data.monthly.series[m.code]).filter(Boolean);
  if (!s.length) return null;
  const pick = (k, c) => sumSeries(s.map(x => x[k][c]));
  return {
    months: data.monthly.months,
    arrivals: { total: pick('arrivals', 'total'), domestic: pick('arrivals', 'domestic'), foreign: pick('arrivals', 'foreign') },
    nights: { total: pick('nights', 'total'), domestic: pick('nights', 'domestic'), foreign: pick('nights', 'foreign') },
    source: `SURS table 2164466S — ${d.municipalities.map(m => m.name).join(', ')}`,
  };
}

// Daily series (experimental SURS table). Returns null when not covered.
export function dailyFor(d, data) {
  if (!data.daily || !d.dailyMunicipalities?.length) return null;
  const s = d.dailyMunicipalities.map(c => data.daily.series[c]).filter(Boolean);
  if (!s.length) return null;
  const covered = d.dailyMunicipalities.filter(c => data.daily.series[c]);
  const partial = d.municipalities.filter(m => !covered.includes(m.code)).map(m => m.name);
  return { days: data.daily.days, arrivals: sumSeries(s.map(x => x.arrivals)), nights: sumSeries(s.map(x => x.nights)), partial };
}

export const lastIndex = arr => { for (let i = arr.length - 1; i >= 0; i--) if (arr[i] != null) return i; return -1; };
export function percentileOf(values, v) {
  const xs = values.filter(x => x != null);
  if (!xs.length || v == null) return null;
  return xs.filter(x => x < v).length / xs.length + xs.filter(x => x === v).length / xs.length / 2;
}
export const INTENSITY = [
  { level: 1, label: 'Very quiet', color: 'var(--int-1)', hex: '#84b9f3' },
  { level: 2, label: 'Quiet', color: 'var(--int-2)', hex: '#519ced' },
  { level: 3, label: 'Moderate', color: 'var(--int-3)', hex: '#257de0' },
  { level: 4, label: 'Busy', color: 'var(--int-4)', hex: '#1b64be' },
  { level: 5, label: 'Very busy', color: 'var(--int-5)', hex: '#0e3d7e' },
];
export const intensityFromPct = p => p == null ? null : INTENSITY[Math.min(4, Math.floor(p * 5))];

// Intensity from the latest recorded day, relative to the destination's own daily history.
export function latestDayIntensity(d, data) {
  const ds = dailyFor(d, data);
  if (!ds) return null;
  const i = lastIndex(ds.nights);
  if (i < 0) return null;
  const pct = percentileOf(ds.nights, ds.nights[i]);
  return { kind: 'historical', date: ds.days[i], nights: ds.nights[i], arrivals: ds.arrivals[i], pct, intensity: intensityFromPct(pct), partial: ds.partial };
}

// Seasonal baseline for a date: mean overnight stays on the same calendar day ±3 days in earlier years.
// This is an ESTIMATE (a historical average), never a measurement.
export function seasonalBaseline(d, data, date = new Date()) {
  const ds = dailyFor(d, data);
  if (!ds) return null;
  const doy = dt => { const t = new Date(dt + 'T12:00:00Z'); return Math.floor((t - Date.UTC(t.getUTCFullYear(), 0, 0)) / 864e5); };
  const target = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 864e5);
  const year = date.getFullYear();
  const vals = [], years = new Set();
  ds.days.forEach((dt, i) => {
    const y = +dt.slice(0, 4);
    if (y >= year || ds.nights[i] == null) return;
    const diff = Math.abs(doy(dt) - target);
    if (Math.min(diff, 365 - diff) <= 3) { vals.push(ds.nights[i]); years.add(y); }
  });
  if (vals.length < 5) return null;
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const pct = percentileOf(ds.nights, mean);
  return { kind: 'estimate', nights: Math.round(mean), years: [...years].sort(), n: vals.length, pct, intensity: intensityFromPct(pct), min: Math.min(...vals), max: Math.max(...vals) };
}

// Region-level intensity from the latest month vs all months.
export function latestMonthIntensity(d, data) {
  const m = monthlyFor(d, data);
  if (!m) return null;
  const i = lastIndex(m.nights.total);
  const pct = percentileOf(m.nights.total, m.nights.total[i]);
  return { kind: 'historical', month: m.months[i], nights: m.nights.total[i], pct, intensity: intensityFromPct(pct) };
}

export function monthSummary(d, data) {
  const m = monthlyFor(d, data);
  if (!m) return null;
  const i = lastIndex(m.nights.total);
  const j = i - 12;
  const yoy = (a, b) => a != null && b ? (a - b) / b : null;
  const sum12 = (arr, end) => { let s = 0; for (let k = end - 11; k <= end; k++) { if (k < 0 || arr[k] == null) return null; s += arr[k]; } return s; };
  const r12 = sum12(m.nights.total, i), r12p = sum12(m.nights.total, i - 12);
  const foreignShare = m.nights.foreign[i] != null && m.nights.total[i] ? m.nights.foreign[i] / m.nights.total[i] : null;
  return { month: m.months[i], nights: m.nights.total[i], arrivals: m.arrivals.total[i], nightsYoY: yoy(m.nights.total[i], m.nights.total[j]), arrivalsYoY: yoy(m.arrivals.total[i], m.arrivals.total[j]),
    rolling12: r12, rolling12YoY: yoy(r12, r12p), foreignShare, avgStay: m.arrivals.total[i] ? m.nights.total[i] / m.arrivals.total[i] : null };
}

export function bedplaces(d, data) {
  if (!data.capacity || d.regionLevel) return null;
  const y = data.capacity.years.at(-1);
  let s = 0;
  for (const m of d.municipalities) { const v = data.capacity.capacity[m.code]?.[y]; if (v == null) return null; s += v; }
  return { year: y, beds: s };
}

export function pearson(xs, ys) {
  const p = xs.map((x, i) => [x, ys[i]]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  const n = p.length;
  if (n < 20) return { r: null, n };
  const mx = p.reduce((a, q) => a + q[0], 0) / n, my = p.reduce((a, q) => a + q[1], 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of p) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  return { r: sxx && syy ? sxy / Math.sqrt(sxx * syy) : null, n };
}

export function sourceStatus(data, id) { return data.status?.sources?.[id] ?? null; }
