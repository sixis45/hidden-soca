// Runs every source adapter, writes site/data/*.json and a status file (site/data/status.json)
// used by the dashboard's source-reliability panel. A failing source never aborts the run:
// the previous file is kept and flagged stale.
import { loadDestinations, writeJson, readJson, OUT_DIR } from './lib.mjs';
import { fetchSurs } from './sources/surs.mjs';
import { fetchEurostat } from './sources/eurostat.mjs';
import { fetchWeatherHistory, fetchArso } from './sources/weather.mjs';
import { fetchOsmParking } from './sources/osm.mjs';
import { fetchLiveParking, fetchTnpMonitoring } from './sources/live-parking.mjs';
import { join } from 'node:path';

const only = process.argv[2]?.split(',');
const destinations = await loadDestinations();
const jobs = {
  surs: () => fetchSurs(destinations),
  eurostat: () => fetchEurostat(),
  weather: () => fetchWeatherHistory(destinations),
  arso: () => fetchArso(destinations),
  osm: () => fetchOsmParking(destinations),
  live: () => fetchLiveParking(),
  tnp: () => fetchTnpMonitoring(),
};
const prev = await readJson(join(OUT_DIR, 'status.json'), { sources: {} });
const status = { generatedAt: new Date().toISOString(), sources: { ...prev.sources } };
let failures = 0;
for (const [name, fn] of Object.entries(jobs)) {
  if (only && !only.includes(name)) continue;
  const t0 = Date.now();
  try {
    for (const s of await fn()) status.sources[s.id] = { ...s, fetchedAt: new Date().toISOString() };
    console.log(`✓ ${name} (${Date.now() - t0} ms)`);
  } catch (e) {
    failures++;
    console.error(`✗ ${name}: ${e.message}`);
    status.sources[name] = { ...(prev.sources[name] ?? {}), id: name, ok: false, error: String(e.message), failedAt: new Date().toISOString() };
  }
}
await writeJson('status.json', status);
console.log(`done, ${failures} job(s) failed`);
