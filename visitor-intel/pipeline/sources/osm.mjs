// OpenStreetMap parking inventory via the Overpass API. Data © OpenStreetMap contributors, ODbL 1.0.
// This is the *mapped* supply of parking, not occupancy.
import { http, writeJson, readJson, OUT_DIR, sleep } from '../lib.mjs';
import { haversine } from './weather.mjs';
import { join } from 'node:path';

const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];

export async function fetchOsmParking(destinations) {
  const areas = destinations.flatMap(d => d.parkingSearch.map(p => ({ ...p, dest: d.id })));
  const q = `[out:json][timeout:90];(${areas.map(a => `nwr["amenity"="parking"](around:${a.r},${a.lat},${a.lon});`).join('')});out center tags;`;
  let json, used, errors = [];
  for (const m of MIRRORS) {
    try { json = await http(m, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 120000, retries: 1 }); used = m; break; }
    catch (e) { errors.push(String(e.message)); await sleep(3000); }
  }
  if (!json) {
    const prev = await readJson(join(OUT_DIR, 'osm-parking.json'));
    if (prev) { prev.stale = true; prev.lastError = errors.join(' | '); await writeJson('osm-parking.json', prev); }
    return [{ id: 'osm-parking', ok: false, stale: !!prev, error: errors.join(' | ') }];
  }
  const byDest = Object.fromEntries(destinations.map(d => [d.id, []]));
  for (const el of json.elements) {
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
    if (lat == null) continue;
    const t = el.tags ?? {};
    if (['private', 'customers', 'no'].includes(t.access)) continue;
    const dests = [...new Set(areas.filter(a => haversine(a.lat, a.lon, lat, lon) * 1000 <= a.r).map(a => a.dest))];
    const cap = parseInt(t.capacity, 10);
    const rec = { id: `${el.type}/${el.id}`, lat: +lat.toFixed(5), lon: +lon.toFixed(5), name: t.name ?? null, capacity: Number.isFinite(cap) ? cap : null, fee: t.fee ?? null, kind: t.parking ?? null, access: t.access ?? null, operator: t.operator ?? null };
    for (const d of dests) byDest[d].push(rec);
  }
  const summary = Object.fromEntries(Object.entries(byDest).map(([k, v]) => [k, { lots: v.length, withCapacity: v.filter(x => x.capacity).length, taggedCapacity: v.reduce((a, x) => a + (x.capacity ?? 0), 0), paid: v.filter(x => x.fee === 'yes').length }]));
  await writeJson('osm-parking.json', { source: 'OpenStreetMap via Overpass API', endpoint: used, osmTimestamp: json.osm3s?.timestamp_osm_base, fetchedAt: new Date().toISOString(), summary, lots: byDest });
  return [{ id: 'osm-parking', ok: true, records: json.elements.length }];
}
