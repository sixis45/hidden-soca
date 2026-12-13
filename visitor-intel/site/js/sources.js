import { load, loadOptional } from './data.js';
import { header, footer, setUpdated, chip, esc, dateTimeLabel, ageLabel, provenanceLegend } from './ui.js';
import { reliability } from './reliability.js';

document.getElementById('header').innerHTML = header('sources');
document.getElementById('footer').innerHTML = footer();
document.getElementById('prov').innerHTML = provenanceLegend();
const [cat, status] = await Promise.all([load('config/sources.json'), loadOptional('data/status.json')]);
setUpdated(status);

const st = status?.sources ?? {};
document.getElementById('status').innerHTML = status ? `<div class="table-scroll" style="max-height:360px"><table><thead><tr><th>Job</th><th>Result</th><th>Latest period in data</th><th>Fetched</th><th>Detail</th></tr></thead><tbody>${Object.values(st).sort((a, b) => a.id.localeCompare(b.id)).map(s => `<tr><td><code>${esc(s.id)}</code></td><td>${s.ok ? '✓ OK' : `${chip('stale', 'Failed')}`}</td><td>${esc(s.latestPeriod ?? '—')}</td><td class="small">${s.fetchedAt ? `${dateTimeLabel(s.fetchedAt)} <span class="faint">(${ageLabel(s.fetchedAt)})</span>` : '—'}</td><td class="small">${esc(s.error ?? (s.records ? `${s.records.toLocaleString('en-GB')} records` : ''))}</td></tr>`).join('')}</tbody></table></div>
  <p class="small muted" style="margin-top:.5rem">Pipeline run started ${dateTimeLabel(status.generatedAt)}. Statistical sources refresh daily; parking snapshots refresh on each scheduled run.</p>` : `${chip('unavailable')} No status file.`;

document.getElementById('cat').innerHTML = `<thead><tr><th>Reliability</th><th style="min-width:240px">Source and data</th><th style="min-width:200px">Update frequency and access method</th><th style="min-width:170px">Licence</th><th style="min-width:240px">Coverage and verified accessibility</th></tr></thead><tbody>${cat.sources.map(s => {
  const r = reliability(s, s.statusIds.map(id => st[id]));
  return `<tr id="${s.id}">
    <td><span class="grade grade-${r.grade}" title="${r.score != null ? `score ${r.score.toFixed(2)}: ${r.factors.map(f => `${f[0]} ${f[1].toFixed(2)}`).join(', ')}` : 'not integrated'}">${r.grade === 'X' ? '—' : r.grade}</span><div class="tiny faint">${esc(r.label)}</div></td>
    <td><b>${esc(s.name)}</b><div class="tiny">${esc(s.publisher)}</div><div class="tiny"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url.replace(/^https?:\/\//, '').slice(0, 60))}</a></div><div class="small muted" style="margin-top:.25rem">${esc(s.dataType)}</div><div style="margin-top:.3rem">${chip(s.label)} ${s.integrated ? '<span class="tiny">integrated</span>' : '<span class="tiny faint">not integrated</span>'}</div></td>
    <td class="small"><b>${esc(s.updateFrequency)}</b><div class="faint" style="margin-top:.25rem">${esc(s.api)}</div></td>
    <td class="small">${esc(s.licence)}</td>
    <td class="small"><b>Coverage:</b> ${esc(s.coverage)}<div style="margin-top:.25rem"><b>Verified:</b> ${esc(s.verified)}</div><div class="faint" style="margin-top:.25rem">${esc(s.caveats ?? '')}</div></td>
  </tr>`;
}).join('')}</tbody>`;

document.getElementById('missing').innerHTML = [
  '<b>Real-time visitor counts</b> at any destination. None are published under an open licence. Bled\'s ObiskoMeter exists but its terms forbid reuse; Triglav National Park\'s trail counters are not published as data.',
  '<b>Day visitors.</b> Official statistics count overnight guests only. Day trips (Bled, Vintgar, Postojna Cave, Škocjan, Soča gorges, Ljubljana old town) are the largest blind spot.',
  '<b>Live road traffic and congestion.</b> DATEX II feeds via NCUP need registration; promet.si did not answer automated requests from the build server.',
  '<b>Parking occupancy outside Ljubljana and three Triglav National Park car parks.</b> No feeds for Bled, Bohinj (Ukanc, Savica, Vogel), Kranjska Gora, Bovec, Kobarid, Tolmin or Postojna Cave.',
  '<b>Attraction ticketing</b> (Postojna Cave, Škocjan Caves, Vintgar Gorge, Vogel, Pletna boats). Operators publish annual totals in press releases at most.',
  '<b>Mobile-network or card-payment footfall.</b> Commercial products only; would need licensing and a privacy review.',
  '<b>Google Popular Times.</b> No permitted API; Google\'s terms forbid scraping.',
].map(x => `<li>${x}</li>`).join('');
document.getElementById('limits').innerHTML = [
  'The "latest recorded day" intensity comes from SURS <b>experimental</b> daily statistics: about one week old and open to revision. Divača (Škocjan Caves) is not in the daily table.',
  '"Typical for today" is an <b>estimate</b>: the average of the same dates in previous years. It cannot reflect weather, events or closures today.',
  'Intensity levels compare a destination with <b>its own</b> history (quintiles), not with other destinations. "Very busy" in Bohinj is far fewer people than "Moderate" in Ljubljana.',
  'Bed utilisation is this site\'s own ratio (overnight stays ÷ bedplace-days), not SURS\'s official net occupancy rate.',
  'OpenStreetMap car parks show supply. Capacity is often untagged, so totals understate it.',
  'LPT and TNP parking values are <b>snapshots</b> taken when the pipeline runs (about every 30 minutes during the day on the main branch), not a live connection. Neither operator publishes an open-data licence: they are attributed and should be licensed before commercial use.',
  'Weather correlations use ERA5 reanalysis for a single grid point and registered overnight guests. They show association, not cause.',
  'Residents\' perception data is regional (statistical region), from a single SURS experimental survey year.',
].map(x => `<li>${x}</li>`).join('');
