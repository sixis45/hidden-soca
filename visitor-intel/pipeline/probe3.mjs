// Third-round probe: SURS table metadata for the tables the pipeline uses,
// LPT occupancy page and TNP car-park occupancy pages.
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'probe');
const UA = 'SloveniaVisitorIntel/0.1 (open-data research probe)';
const get = async (u) => { try { const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(40000) }); return { status: r.status, ct: r.headers.get('content-type'), url: r.url, body: await r.text() }; } catch (e) { return { error: String(e?.cause?.code ?? e?.message) }; } };
await mkdir(join(DIR, 'pages'), { recursive: true });
const out = { meta: {} };
for (const id of ['2164466S', '2186103S', '2164527S', '2164445S', '0306604S', '0307304S', '2183301S', '2164439S']) {
  const m = await get(`https://pxweb.stat.si/SiStatData/api/v1/en/Data/${id}.px`);
  try { const j = JSON.parse(m.body); out.meta[id] = { title: j.title, variables: j.variables.map(v => ({ code: v.code, text: v.text, time: v.time, n: v.values.length, values: v.values, valueTexts: v.valueTexts })) }; }
  catch { out.meta[id] = { status: m.status ?? m.error, snippet: m.body?.slice(0, 300) }; }
}
for (const [name, u] of [
  ['lpt-zasedenost', 'https://www.lpt.si/parkirisca/informacije-za-parkiranje/prikaz-zasedenosti-parkirisc'],
  ['tnp-vrata', 'https://www.tnp.si/en/visiting-park/latest/car-park-occupany-vrata-valley/'],
  ['tnp-mangrt', 'https://www.tnp.si/en/visiting-park/latest/zasedenost-parkirnih-mest-mangrt/'],
  ['tnp-mobility', 'https://www.tnp.si/en/visiting-park/latest/mobility/'],
  ['tnp-lepena', 'https://www.tnp.si/en/visiting-park/latest/dolina-lepena/'],
  ['tnp-robots', 'https://www.tnp.si/robots.txt'],
  ['ncup-terms', 'https://www.ncup.si/en/terms-of-use'],
]) {
  const r = await get(u);
  out['page:' + name] = { status: r.status ?? r.error, url: r.url, ct: r.ct, bytes: r.body?.length };
  if (r.body) await writeFile(join(DIR, 'pages', name + '.html'), r.body);
}
await writeFile(join(DIR, 'probe3-results.json'), JSON.stringify(out, null, 1));
console.log(Object.fromEntries(Object.entries(out.meta).map(([k, v]) => [k, v.title ?? v.status])));
