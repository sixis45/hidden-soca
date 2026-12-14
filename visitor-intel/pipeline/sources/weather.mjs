// Weather: Open-Meteo historical archive (ERA5 reanalysis, CC BY 4.0) for correlations,
// plus an ARSO station-observation snapshot (Slovenian Environment Agency; reuse with attribution).
// Live current conditions are fetched in the browser from Open-Meteo, not here.
import { http, writeJson, round } from '../lib.mjs';

export async function fetchWeatherHistory(destinations) {
  const end = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10); // archive lags ~5 days
  const out = { source: 'Open-Meteo Historical Weather API (ERA5/ERA5-Land reanalysis)', start: '2020-01-01', end, points: {} };
  for (const d of destinations) {
    const p = d.weatherPoint;
    const j = await http(`https://archive-api.open-meteo.com/v1/archive?latitude=${p.lat}&longitude=${p.lon}&start_date=2020-01-01&end_date=${end}&daily=temperature_2m_mean,temperature_2m_max,precipitation_sum,sunshine_duration&timezone=Europe%2FLjubljana`, { timeout: 90000 });
    out.points[d.id] = { label: p.label, lat: p.lat, lon: p.lon, elevation: j.elevation, days: j.daily.time, tmean: j.daily.temperature_2m_mean, tmax: j.daily.temperature_2m_max, precip: j.daily.precipitation_sum, sunH: j.daily.sunshine_duration.map(s => round(s / 3600, 1)) };
  }
  await writeJson('weather-history.json', out);
  return [{ id: 'weather-history', ok: true, latestPeriod: end }];
}

const tag = (block, name) => { const m = block.match(new RegExp(`<${name}>([^<]*)</${name}>`)); return m ? m[1].trim() : null; };
const ARSO_FEEDS = [
  'https://meteo.arso.gov.si/uploads/probase/www/observ/surface/text/sl/observationAms_si_latest.xml', // all automatic stations
  'https://meteo.arso.gov.si/uploads/probase/www/observ/surface/text/en/observation_si_latest.xml',   // main stations (hourly)
];
const MAX_KM = 25;     // beyond this a station does not describe the destination
const MAX_ALT_DIFF = 500; // m — skips mountain-top stations (e.g. Kanin, Kredarica) for valley towns

export async function fetchArso(destinations) {
  const byName = new Map();
  const errors = [];
  for (const url of ARSO_FEEDS) {
    let xml;
    try { xml = await http(url, { as: 'text' }); } catch (e) { errors.push(String(e.message)); continue; }
    for (const [, b] of xml.matchAll(/<metData>([\s\S]*?)<\/metData>/g)) {
      const st = {
        id: tag(b, 'domain_meteosiId'), name: tag(b, 'domain_longTitle') ?? tag(b, 'domain_title'), lat: +tag(b, 'domain_lat'), lon: +tag(b, 'domain_lon'), alt: +tag(b, 'domain_altitude'),
        valid: tag(b, 'tsValid_issued_UTC') ?? tag(b, 'tsValid_issued'), t: num(tag(b, 't')), rh: num(tag(b, 'rh')), wind: num(tag(b, 'ff_val')),
        sky: tag(b, 'nn_shortText'), wx: tag(b, 'wwsyn_shortText'), rain: num(tag(b, 'rr_val')),
      };
      if (!Number.isFinite(st.lat) || st.t == null) continue;
      const key = `${st.lat.toFixed(2)},${st.lon.toFixed(2)}`;
      if (!byName.has(key)) byName.set(key, st);
    }
  }
  const stations = [...byName.values()];
  if (!stations.length) throw new Error(`no ARSO observations: ${errors.join(' | ')}`);
  const nearest = {};
  for (const d of destinations) {
    const p = d.weatherPoint;
    const best = stations.map(s => ({ s, km: haversine(p.lat, p.lon, s.lat, s.lon) })).filter(x => x.km <= MAX_KM && (p.elev == null || !Number.isFinite(x.s.alt) || Math.abs(x.s.alt - p.elev) <= MAX_ALT_DIFF)).sort((a, b) => a.km - b.km)[0];
    if (best) nearest[d.id] = { ...best.s, distanceKm: round(best.km, 1) };
  }
  await writeJson('arso-now.json', { source: 'ARSO — Slovenian Environment Agency, automatic station observations', fetchedAt: new Date().toISOString(), stationCount: stations.length, maxDistanceKm: MAX_KM, nearest, stations });
  return [{ id: 'arso', ok: true, records: stations.length, detail: `${Object.keys(nearest).length}/${destinations.length} destinations have a station within ${MAX_KM} km` }];
}
const num = v => v == null || v === '' ? null : Number.isFinite(+v) ? +v : null;
export function haversine(a1, o1, a2, o2) {
  const R = 6371, r = x => x * Math.PI / 180;
  const h = Math.sin(r(a2 - a1) / 2) ** 2 + Math.cos(r(a1)) * Math.cos(r(a2)) * Math.sin(r(o2 - o1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
