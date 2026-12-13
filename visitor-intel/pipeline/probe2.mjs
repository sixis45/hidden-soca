// Second-round probe: SURS table discovery, OPSI package details, and the
// pages that showed occupancy/visitor keywords (saved for inspection).
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'probe');
const UA = 'SloveniaVisitorIntel/0.1 (open-data research probe)';
const get = async (u, init = {}) => { try { const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000), ...init }); return { status: r.status, ct: r.headers.get('content-type'), url: r.url, body: await r.text() }; } catch (e) { return { error: String(e?.cause?.code ?? e?.message) }; } };
await mkdir(join(DIR, 'pages'), { recursive: true });
const out = {};

// SURS: list of all tables in the Data database, keep tourism/transport ones
const list = await get('https://pxweb.stat.si/SiStatData/api/v1/en/Data');
out.sursListStatus = list.status ?? list.error;
let tables = [];
try { tables = JSON.parse(list.body); } catch {}
out.sursTableCount = tables.length;
out.sursTourism = tables.filter(t => /touris|overnight|arrival|accommodation|guest|bed|transport|vehicle|road/i.test(t.text)).map(t => ({ id: t.id, text: t.text, updated: t.updated }));
// metadata for municipality-level tourism tables
out.sursMeta = {};
for (const t of out.sursTourism.filter(t => /municipal|region/i.test(t.text) && /touris|overnight|arrival/i.test(t.text)).slice(0, 12)) {
  const m = await get(`https://pxweb.stat.si/SiStatData/api/v1/en/Data/${t.id}`);
  try { const j = JSON.parse(m.body); out.sursMeta[t.id] = { title: j.title, variables: j.variables.map(v => ({ code: v.code, text: v.text, n: v.values.length, values: v.values.slice(0, 400), valueTexts: v.valueTexts.slice(0, 400), time: v.time })) }; } catch { out.sursMeta[t.id] = { status: m.status, snippet: m.body?.slice(0, 300) }; }
}

// OPSI package details
out.opsi = {};
for (const n of ['parkirisca-v-mestni-obcini-ljubljana', 'pldp-karte-prometnih-obremenitev', 'dnevni-promet-kolesarjev-na-stevnih-mestih']) {
  const r = await get(`https://podatki.gov.si/api/3/action/package_show?id=${n}`);
  try { const p = JSON.parse(r.body).result; out.opsi[n] = { title: p.title, notes: p.notes, license: p.license_title, license_id: p.license_id, modified: p.metadata_modified, extras: p.extras, resources: p.resources.map(x => ({ name: x.name, format: x.format, url: x.url, size: x.size, modified: x.last_modified })) }; } catch { out.opsi[n] = { status: r.status ?? r.error }; }
}
const opsiSearch = await get('https://podatki.gov.si/api/3/action/package_search?q=' + encodeURIComponent('prometne obremenitve') + '&rows=20');
try { out.opsiPldp = JSON.parse(opsiSearch.body).result.results.map(p => ({ name: p.name, title: p.title, res: p.resources.map(r => [r.format, r.url]) })); } catch {}

// Save pages for manual inspection
for (const [name, u] of [
  ['bled-obiskometer', 'https://www.bled.si/obiskometer/'],
  ['lpt-parkirisca', 'https://www.lpt.si/parkirisca'],
  ['lpt-lokacije', 'https://www.lpt.si/parkirisca/lokacije-in-opis-parkirisc'],
  ['tnp-home', 'https://www.tnp.si/en/'],
  ['e-bled-parkirisca', 'https://www.e-bled.si/parkirisca-na-bledu/'],
  ['ncup-en', 'https://www.ncup.si/en'],
  ['bled-robots-txt', 'https://www.bled.si/robots.txt'],
  ['lpt-robots-txt', 'https://www.lpt.si/robots.txt'],
  ['ljubljana-mobilnost', 'https://www.ljubljana.si/sl/moja-ljubljana/promet-in-mobilnost/'],
  ['sto-research', 'https://www.slovenia.info/en/business/research-and-analysis'],
  ['drsi-pldp', 'https://www.gov.si/drzavni-organi/organi-v-sestavi/direkcija-za-infrastrukturo/o-direkciji/sektor-za-upravljanje-cest/promet/'],
]) {
  const r = await get(u);
  out['page:' + name] = { status: r.status ?? r.error, url: r.url, ct: r.ct, bytes: r.body?.length };
  if (r.body) await writeFile(join(DIR, 'pages', name + '.html'), r.body);
}
// promet.si from runner (retry, longer timeout)
out.prometRetry = (await get('https://www.promet.si/robots.txt', { signal: AbortSignal.timeout(60000) })).status ?? 'fail';

await writeFile(join(DIR, 'probe2-results.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ surs: out.sursTableCount, tourism: out.sursTourism.length, meta: Object.keys(out.sursMeta) }));
