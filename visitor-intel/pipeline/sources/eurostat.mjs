// Eurostat dissemination API (JSON-stat 2.0). Licence: CC BY 4.0 (Eurostat copyright notice).
import { http, jsonStat, writeJson } from '../lib.mjs';
const ES = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data';

export async function fetchEurostat() {
  const out = { source: 'Eurostat', datasets: {} };
  const nim = jsonStat(await http(`${ES}/tour_occ_nim?geo=SI&unit=NR&c_resid=TOTAL&nace_r2=I551-I553&sinceTimePeriod=2019-01`));
  const arm = jsonStat(await http(`${ES}/tour_occ_arm?geo=SI&unit=NR&c_resid=TOTAL&nace_r2=I551-I553&sinceTimePeriod=2019-01`));
  const months = nim.codes('time');
  out.datasets.national = { ids: ['tour_occ_arm', 'tour_occ_nim'], months, arrivals: months.map(t => arm.get({ time: t })), nights: months.map(t => nim.get({ time: t })) };
  const n3 = jsonStat(await http(`${ES}/tour_occ_nin3?geo=SI042&geo=SI043&geo=SI041&geo=SI044&geo=SI038&unit=NR&c_resid=TOTAL&nace_r2=I551-I553`));
  const years = n3.codes('time');
  out.datasets.nuts3 = { id: 'tour_occ_nin3', years, regions: Object.fromEntries(n3.codes('geo').map(g => [g, { name: n3.labels('geo')[g], nights: years.map(y => n3.get({ geo: g, time: y })) }])) };
  // EU comparison: monthly nights in Slovenia vs Austria/Croatia/Italy for seasonality context
  const cmp = jsonStat(await http(`${ES}/tour_occ_nim?geo=SI&geo=AT&geo=HR&geo=IT&unit=NR&c_resid=TOTAL&nace_r2=I551-I553&sinceTimePeriod=2024-01`));
  const cm = cmp.codes('time');
  out.datasets.compare = { months: cm, countries: Object.fromEntries(cmp.codes('geo').map(g => [g, { name: cmp.labels('geo')[g], nights: cm.map(t => cmp.get({ geo: g, time: t })) }])) };
  await writeJson('eurostat.json', out);
  const lastIdx = out.datasets.national.nights.findLastIndex(v => v != null);
  return [{ id: 'eurostat', ok: true, latestPeriod: months[lastIdx] }];
}
