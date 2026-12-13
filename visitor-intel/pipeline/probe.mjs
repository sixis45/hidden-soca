// Source-accessibility probe. Runs in CI (open internet) and records what each
// candidate source actually returns, so the source catalogue is based on
// observed behaviour rather than assumptions. Output: data/probe/probe-results.json
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'probe', 'probe-results.json');
const UA = 'SloveniaVisitorIntel/0.1 (open-data research probe)';
const KEYWORDS = ['obisko', 'api', '.json', 'geojson', 'parkir', 'occupan', 'zasedenost', 'stevec', 'števec', 'datex', 'counter', 'prost'];

async function probe(id, url, opts = {}) {
  const t0 = Date.now();
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: opts.accept ?? '*/*' }, redirect: 'follow', signal: AbortSignal.timeout(25000), ...(opts.init ?? {}) });
    const ct = res.headers.get('content-type') ?? '';
    const body = await res.text();
    const out = { id, url, finalUrl: res.url, status: res.status, contentType: ct, bytes: body.length, ms: Date.now() - t0 };
    if (/html/.test(ct)) {
      const lower = body.toLowerCase();
      out.keywordHits = Object.fromEntries(KEYWORDS.map(k => [k, lower.split(k).length - 1]).filter(([, n]) => n > 0));
      // capture urls that look like data endpoints
      out.dataLikeUrls = [...new Set((body.match(/https?:\/\/[^"'\s<>]+/g) ?? []).filter(u => /api|json|obisko|parkir|stevc|datex|feed|xml/i.test(u)))].slice(0, 60);
      out.snippet = body.replace(/\s+/g, ' ').slice(0, 600);
    } else {
      out.snippet = body.slice(0, opts.snippet ?? 2500);
    }
    if (opts.keep) out.json = (() => { try { return JSON.parse(body); } catch { return null; } })();
    return out;
  } catch (e) {
    return { id, url, error: String(e?.cause?.code ?? e?.message ?? e), ms: Date.now() - t0 };
  }
}

const results = [];
const add = async (...a) => { const r = await probe(...a); results.push(r); console.log(r.status ?? r.error, r.id, r.url); return r; };

// --- SURS PxWeb: walk the tourism branch and list every table ---------------
const PX = 'https://pxweb.stat.si/SiStatData/api/v1/en/SiStatData';
const root = await add('surs-root', 'https://pxweb.stat.si/SiStatData/api/v1/en/', { keep: true });
const surs = { tree: [] };
async function walk(path, depth) {
  const r = await probe('surs-walk', `${PX}/${path}`, { keep: true });
  if (!Array.isArray(r.json)) { surs.tree.push({ path, status: r.status, error: r.error, snippet: r.snippet?.slice(0, 200) }); return; }
  for (const n of r.json) {
    const p = path ? `${path}/${n.id}` : n.id;
    if (n.type === 't') surs.tree.push({ path: p, text: n.text, updated: n.updated });
    else if (n.type === 'l' && depth < 4 && (depth > 0 || /touris|turiz|gostins|accommod|transport|promet/i.test(n.text + n.id))) {
      surs.tree.push({ path: p, folder: n.text });
      await walk(p, depth + 1);
    }
  }
}
await walk('', 0);
results.push({ id: 'surs-tree', count: surs.tree.length, tree: surs.tree });

// --- OPSI (podatki.gov.si) CKAN search --------------------------------------
for (const q of ['turizem', 'turisti prenočitve', 'promet števci', 'parkirišča', 'parkirisca zasedenost', 'obiskovalci', 'štetje prometa', 'Ljubljana parkirišča', 'Bled', 'Bohinj']) {
  const r = await probe('opsi-search', `https://podatki.gov.si/api/3/action/package_search?q=${encodeURIComponent(q)}&rows=40`, { keep: true });
  const pk = r.json?.result?.results ?? [];
  results.push({ id: 'opsi-search', q, status: r.status, error: r.error, total: r.json?.result?.count,
    packages: pk.map(p => ({ name: p.name, title: p.title, org: p.organization?.title, license: p.license_title, modified: p.metadata_modified, freq: p.frequency ?? p.accrual_periodicity,
      resources: (p.resources ?? []).map(x => ({ name: x.name, format: x.format, url: x.url })).slice(0, 8) })) });
  console.log('opsi', q, r.status, pk.length);
}

// --- Eurostat ----------------------------------------------------------------
const ES = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data';
await add('eurostat-nim', `${ES}/tour_occ_nim?geo=SI&unit=NR&c_resid=TOTAL&nace_r2=I551-I553&sinceTimePeriod=2024-01`, { snippet: 1500 });
await add('eurostat-arm', `${ES}/tour_occ_arm?geo=SI&unit=NR&c_resid=TOTAL&nace_r2=I551-I553&sinceTimePeriod=2024-01`, { snippet: 1500 });
await add('eurostat-nin2', `${ES}/tour_occ_nin2?geo=SI03&geo=SI04&unit=NR&c_resid=TOTAL&nace_r2=I551-I553&sinceTimePeriod=2020`, { snippet: 1500 });
await add('eurostat-nin2m', `${ES}/tour_occ_nin2m?geo=SI04&unit=NR&c_resid=TOTAL&nace_r2=I551-I553&sinceTimePeriod=2024-01`, { snippet: 1500 });
await add('eurostat-nin3', `${ES}/tour_occ_nin3?geo=SI042&unit=NR&nace_r2=I551-I553`, { snippet: 1500 });

// --- Weather -------------------------------------------------------------------
await add('openmeteo-forecast', 'https://api.open-meteo.com/v1/forecast?latitude=46.3683&longitude=14.1146&current=temperature_2m,weather_code,precipitation,wind_speed_10m&timezone=Europe%2FLjubljana');
await add('openmeteo-archive', 'https://archive-api.open-meteo.com/v1/archive?latitude=46.3683&longitude=14.1146&start_date=2024-01-01&end_date=2024-01-05&daily=temperature_2m_mean,precipitation_sum&timezone=Europe%2FLjubljana');
await add('arso-observ-xml', 'https://meteo.arso.gov.si/uploads/probase/www/observ/surface/text/sl/observationAms_si_latest.xml', { snippet: 1500 });
await add('arso-observ-xml-en', 'https://meteo.arso.gov.si/uploads/probase/www/observ/surface/text/en/observation_si_latest.xml', { snippet: 1500 });

// --- OpenStreetMap -----------------------------------------------------------------
await add('overpass', 'https://overpass-api.de/api/interpreter', { init: { method: 'POST', body: 'data=' + encodeURIComponent('[out:json][timeout:25];nwr["amenity"="parking"](around:3000,46.3683,14.1146);out center tags 5;'), headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' } }, snippet: 2000 });
await add('overpass-kumi', 'https://overpass.kumi.systems/api/interpreter?data=' + encodeURIComponent('[out:json][timeout:25];nwr["amenity"="parking"](around:3000,46.3683,14.1146);out center tags 5;'), { snippet: 2000 });
await add('osm-tile', 'https://tile.openstreetmap.org/7/69/45.png');

// --- Traffic ---------------------------------------------------------------------
for (const [id, u] of [
  ['promet-home', 'https://www.promet.si/sl'],
  ['promet-robots', 'https://www.promet.si/robots.txt'],
  ['promet-dc-counters', 'https://www.promet.si/dc/b2b.stevci.geojson.sl_SI'],
  ['promet-dc-events', 'https://www.promet.si/dc/b2b.dogodki.geojson.sl_SI'],
  ['promet-api-counters', 'https://www.promet.si/api/stevci'],
  ['promet-open-data', 'https://www.promet.si/sl/odprti-podatki'],
  ['b2b-promet', 'https://b2b.promet.si/'],
  ['ncup', 'https://www.ncup.si/'],
  ['opendata-si-counters', 'https://opendata.si/promet/counters/'],
  ['opendata-si-events', 'https://opendata.si/promet/events/'],
  ['opendata-si-lpt', 'https://opendata.si/promet/parkirisca/lpt/'],
  ['drsi-counts-page', 'https://www.gov.si/teme/promet-na-cestah/'],
]) await add(id, u);

// --- Parking / visitor counters -----------------------------------------------------
for (const [id, u] of [
  ['bled-home', 'https://www.bled.si/en/'],
  ['bled-robots', 'https://www.bled.si/robots.txt'],
  ['bled-obiskometer-1', 'https://www.bled.si/obiskometer'],
  ['bled-obiskometer-2', 'https://www.bled.si/sl/obiskometer/'],
  ['bled-obiskometer-3', 'https://obiskometer.bled.si/'],
  ['bled-parking', 'https://www.bled.si/en/plan-your-trip/getting-here-and-around/parking/'],
  ['obcina-bled', 'https://www.e-bled.si/'],
  ['bohinj-parking', 'https://www.bohinj.si/en/parking/'],
  ['bohinj-home', 'https://www.bohinj.si/en/'],
  ['kranjska-gora-home', 'https://www.kranjska-gora.si/en'],
  ['soca-valley-home', 'https://www.soca-valley.com/en'],
  ['lpt-parking', 'https://www.lpt.si/parkirisca'],
  ['ljubljana-opendata', 'https://www.ljubljana.si/sl/moja-ljubljana/promet-in-mobilnost/'],
  ['ljubljana-parking-api', 'https://www.lpt.si/api/parking'],
  ['postojna-cave', 'https://www.postojnska-jama.eu/en/'],
  ['tnp', 'https://www.tnp.si/en/'],
  ['sto-research', 'https://www.slovenia.info/en/business/research-and-analysis'],
]) await add(id, u);

await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({ ranAt: new Date().toISOString(), results }, null, 1));
console.log('wrote', OUT, results.length);
