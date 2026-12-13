// B2B data product prototype — kept separate from the public dashboard.
// Produces per-destination CSV/JSON extracts that a municipality, tourism board, hotel group
// or parking operator could receive by e-mail, SFTP or a private API. Uses only the open data
// already collected by the pipeline; partner data (ticketing, counters, parking systems) would
// be merged here under a data-sharing agreement, never published on the public site.
//
//   node commercial/build-partner-export.mjs [destinationId]   ->  commercial/out/<id>/
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const J = async p => JSON.parse(await readFile(join(ROOT, p), 'utf8'));
const [cfg, monthly, daily, weather] = await Promise.all([J('site/config/destinations.json'), J('site/data/surs-monthly.json'), J('site/data/surs-daily.json'), J('site/data/weather-history.json')]);
const only = process.argv[2];
const csv = rows => rows.map(r => r.map(v => v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(',')).join('\n') + '\n';

for (const d of cfg.destinations) {
  if (only && d.id !== only) continue;
  if (d.regionLevel) continue;
  const dir = join(ROOT, 'commercial', 'out', d.id);
  await mkdir(dir, { recursive: true });
  // monthly: one row per municipality and month
  const mrows = [['month', 'municipality', 'arrivals_total', 'arrivals_domestic', 'arrivals_foreign', 'nights_total', 'nights_domestic', 'nights_foreign', 'source']];
  for (const mu of d.municipalities) {
    const s = monthly.series[mu.code];
    monthly.months.forEach((m, i) => mrows.push([m, mu.name, s.arrivals.total[i], s.arrivals.domestic[i], s.arrivals.foreign[i], s.nights.total[i], s.nights.domestic[i], s.nights.foreign[i], 'SURS 2164466S']));
  }
  await writeFile(join(dir, 'monthly.csv'), csv(mrows));
  // daily joined with weather
  const W = weather.points[d.id];
  const wi = new Map(W.days.map((t, i) => [t, i]));
  const drows = [['date', 'municipality', 'arrivals', 'nights', 'tmean_c', 'precip_mm', 'sunshine_h', 'source']];
  for (const code of d.dailyMunicipalities) {
    const s = daily.series[code]; if (!s) continue;
    const name = d.municipalities.find(m => m.code === code)?.name;
    daily.days.forEach((t, i) => { const j = wi.get(t); drows.push([t, name, s.arrivals[i], s.nights[i], j != null ? W.tmean[j] : null, j != null ? W.precip[j] : null, j != null ? W.sunH[j] : null, 'SURS 2186103S (experimental) + Open-Meteo ERA5']); });
  }
  await writeFile(join(dir, 'daily_with_weather.csv'), csv(drows));
  await writeFile(join(dir, 'README.txt'), `${d.name} — open-data extract\nGenerated ${new Date().toISOString()}\n\nmonthly.csv: SURS table 2164466S (Vir: SURS).\ndaily_with_weather.csv: SURS experimental daily table 2186103S joined with Open-Meteo ERA5 reanalysis (CC BY 4.0).\nOvernight guests in registered accommodation only; day visitors are not included.\nCommercial redistribution of Open-Meteo data requires an Open-Meteo commercial plan.\n`);
  console.log('exported', d.id, mrows.length - 1, 'monthly rows,', drows.length - 1, 'daily rows');
}
