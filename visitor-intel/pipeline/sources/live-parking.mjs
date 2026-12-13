// Near-live parking availability published as public web pages (no API, no login):
//  - JP LPT (Ljubljanska parkirišča in tržnice): "Prikaz zasedenosti parkirišč" page. robots.txt allows all.
//  - Triglav National Park (TNP): "Free parking spots" counters on the Vrata, Mangart and Lepena pages.
// Each source is fetched once per pipeline run (not per visitor) and shown as a timestamped snapshot.
// No explicit open-data licence is published for these figures: attribution is given and the
// operators should be asked for permission/feeds before any commercial use (see docs/SOURCES.md).
import { http, writeJson, stripTags } from '../lib.mjs';

const LPT_URL = 'https://www.lpt.si/parkirisca/informacije-za-parkiranje/prikaz-zasedenosti-parkirisc';
const TNP = {
  'tnp-vrata': { url: 'https://www.tnp.si/en/visiting-park/latest/car-park-occupany-vrata-valley/', name: 'Vrata valley (Aljažev dom)', lat: 46.4123, lon: 13.8413, dest: 'kranjska-gora' },
  'tnp-mangrt': { url: 'https://www.tnp.si/en/visiting-park/latest/zasedenost-parkirnih-mest-mangrt/', name: 'Mangart road (Mangrtsko sedlo)', lat: 46.4425, lon: 13.6455, dest: 'soca' },
  'tnp-lepena': { url: 'https://www.tnp.si/en/visiting-park/latest/dolina-lepena/', name: 'Lepena valley', lat: 46.3605, lon: 13.6385, dest: 'soca' },
};

export function parseLpt(html) {
  const text = stripTags(html.replace(/<\/(td|th|div|span|p|li|h\d)>/gi, ' | '));
  const updated = text.match(/Nazadnje osveženo:\s*\|?\s*(\d{1,2}:\d{2})/)?.[1] ?? null;
  const lots = [];
  const re = /Parkirišča \| (Prosto|Zasedeno|Skoraj polno|Polno|Zaprto|Odprto) \| ([^|]+?) \| Dnevni uporabniki \| Prosta \| ([^|]+?) \| Na voljo \| ([^|]+?) \|/g;
  for (const m of text.replace(/\s*\|\s*(\|\s*)*/g, ' | ').matchAll(re)) {
    const free = parseInt(m[3], 10), cap = parseInt(m[4], 10);
    if (lots.some(l => l.name === m[2].trim())) continue;
    lots.push({ name: m[2].trim(), status: m[1], free: Number.isFinite(free) ? free : null, capacity: Number.isFinite(cap) ? cap : null });
  }
  return { updated, lots };
}

export async function fetchLiveParking() {
  const fetchedAt = new Date().toISOString();
  const out = { fetchedAt, sources: {} };
  const status = [];
  try {
    const { updated, lots } = parseLpt(await http(LPT_URL, { as: 'text' }));
    if (!lots.length) throw new Error('page structure changed: no car parks parsed');
    const withNums = lots.filter(l => l.capacity);
    out.sources.lpt = { label: 'Ljubljana — LPT public car parks', url: LPT_URL, dest: 'ljubljana', publisherTime: updated, lots,
      totals: { free: withNums.reduce((a, l) => a + l.free, 0), capacity: withNums.reduce((a, l) => a + l.capacity, 0), reporting: withNums.length, noNumbers: lots.filter(l => l.capacity == null).length } };
    status.push({ id: 'live-lpt', ok: true, records: lots.length });
  } catch (e) { out.sources.lpt = { error: String(e.message), url: LPT_URL, dest: 'ljubljana' }; status.push({ id: 'live-lpt', ok: false, error: String(e.message) }); }

  for (const [id, cfg] of Object.entries(TNP)) {
    try {
      const text = stripTags(await http(cfg.url, { as: 'text' }));
      const free = text.match(/Free parking spots\s*(\d+)/i);
      if (!free) {
        // Not an error: TNP only shows the counter for car parks it currently monitors (seasonal).
        out.sources[id] = { label: `TNP — ${cfg.name}`, url: cfg.url, dest: cfg.dest, lat: cfg.lat, lon: cfg.lon, free: null, unavailable: true, note: 'TNP page currently shows no free-spots counter for this car park.' };
        status.push({ id: `live-${id}`, ok: true, records: 0, detail: 'no counter published right now' });
        continue;
      }
      const after = text.slice(text.indexOf(free[0]) + free[0].length, text.indexOf(free[0]) + free[0].length + 260);
      const closure = after.match(/[^.]*\b(closed|closure)\b[^.]*\./i)?.[0]?.trim() ?? null;
      out.sources[id] = { label: `TNP — ${cfg.name}`, url: cfg.url, dest: cfg.dest, lat: cfg.lat, lon: cfg.lon, free: +free[1], note: closure };
      status.push({ id: `live-${id}`, ok: true });
    } catch (e) { out.sources[id] = { label: `TNP — ${cfg.name}`, url: cfg.url, dest: cfg.dest, error: String(e.message) }; status.push({ id: `live-${id}`, ok: false, error: String(e.message) }); }
  }
  await writeJson('live-parking.json', out);
  return status;
}
