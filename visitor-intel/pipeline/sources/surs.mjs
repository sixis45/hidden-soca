// SURS (Statistical Office of the Republic of Slovenia) via the public PxWeb API.
// Licence: SURS data may be reused with attribution ("Vir: SURS").
import { pxQuery, pxMeta, jsonStat, writeJson } from '../lib.mjs';

const T_MONTHLY = '2164466S';   // arrivals & overnight stays by municipality and country, monthly
const T_DAILY = '2186103S';     // experimental: arrivals & overnight stays by municipality, daily
const T_CAPACITY = '2164527S';  // bedplaces by municipality, annual
const T_REGION = '2164439S';    // arrivals & overnight stays by statistical region, monthly
const T_REGION_IND = '2164445S';// occupancy indicators by statistical region, monthly
const T_SENTIMENT = '0307304S'; // residents: "too many tourists in my municipality" by region (experimental)

const varOf = (meta, re) => meta.variables.find(v => re.test(v.code) || re.test(v.text));

export async function fetchSurs(destinations) {
  const munis = [...new Map(destinations.flatMap(d => d.municipalities).map(m => [m.code, m])).values()];
  const muniCodes = ['0', ...munis.map(m => m.code)];
  const status = [];

  // --- monthly by municipality -------------------------------------------------
  {
    const meta = await pxMeta(T_MONTHLY);
    const vMonth = varOf(meta, /MESEC|MONTH/i), vMuni = varOf(meta, /OBČINE|MUNICIP/i), vCountry = varOf(meta, /DRŽAVA|COUNTRY/i), vMeas = varOf(meta, /MERITVE|MEASURE/i);
    const months = vMonth.values;
    const arrivalsCode = vMeas.values[vMeas.valueTexts.findIndex(t => /arrival/i.test(t))];
    const nightsCode = vMeas.values[vMeas.valueTexts.findIndex(t => /overnight/i.test(t))];
    const ds = jsonStat(await pxQuery(T_MONTHLY, { [vMuni.code]: muniCodes, [vCountry.code]: ['0', '1', '2'], [vMeas.code]: [arrivalsCode, nightsCode], [vMonth.code]: '*' }));
    const series = {};
    for (const m of muniCodes) {
      const s = (meas, c) => months.map(t => ds.get({ [vMonth.code]: t, [vMuni.code]: m, [vCountry.code]: c, [vMeas.code]: meas }));
      series[m] = { arrivals: { total: s(arrivalsCode, '0'), domestic: s(arrivalsCode, '1'), foreign: s(arrivalsCode, '2') }, nights: { total: s(nightsCode, '0'), domestic: s(nightsCode, '1'), foreign: s(nightsCode, '2') } };
    }
    const names = Object.fromEntries(muniCodes.map(c => [c, vMuni.valueTexts[vMuni.values.indexOf(c)]]));
    await writeJson('surs-monthly.json', { table: T_MONTHLY, title: meta.title, months, names, series });
    status.push({ id: 'surs-monthly', ok: true, records: months.length * muniCodes.length, latestPeriod: months.at(-1) });

    // top source countries over the latest 12 months
    const last12 = months.slice(-12);
    const countryCodes = vCountry.values.filter(c => !['0', '1', '2'].includes(c));
    const dc = jsonStat(await pxQuery(T_MONTHLY, { [vMuni.code]: muniCodes, [vCountry.code]: countryCodes, [vMeas.code]: [nightsCode], [vMonth.code]: last12 }));
    const countries = {};
    for (const m of muniCodes) {
      const rows = countryCodes.map(c => ({ code: c, name: vCountry.valueTexts[vCountry.values.indexOf(c)].replace(/^[\d.]+\s*/, ''), nights: last12.reduce((a, t) => a + (dc.get({ [vMonth.code]: t, [vMuni.code]: m, [vCountry.code]: c, [vMeas.code]: nightsCode }) ?? 0), 0) }));
      countries[m] = rows.filter(r => r.nights > 0).sort((a, b) => b.nights - a.nights).slice(0, 10);
    }
    await writeJson('surs-countries.json', { table: T_MONTHLY, period: [last12[0], last12.at(-1)], measure: 'Overnight stays', countries });
    status.push({ id: 'surs-countries', ok: true, latestPeriod: last12.at(-1) });
  }

  // --- daily (experimental) ------------------------------------------------------
  {
    const meta = await pxMeta(T_DAILY);
    const vDay = varOf(meta, /^DAN$|DAY/i), vMuni = varOf(meta, /OBČINE|MUNICIP/i), vCountry = varOf(meta, /DRŽAVA|COUNTRY/i), vMeas = varOf(meta, /MERITVE|MEASURE/i);
    const available = destinations.flatMap(d => d.dailyMunicipalities).filter(c => vMuni.values.includes(c));
    const codes = ['0', ...new Set(available)];
    const arrivalsCode = vMeas.values[vMeas.valueTexts.findIndex(t => /arrival/i.test(t))];
    const nightsCode = vMeas.values[vMeas.valueTexts.findIndex(t => /overnight/i.test(t))];
    const days = vDay.values;
    const ds = jsonStat(await pxQuery(T_DAILY, { [vMuni.code]: codes, [vCountry.code]: ['0'], [vMeas.code]: [arrivalsCode, nightsCode], [vDay.code]: '*' }));
    const iso = d => `${d.slice(0, 4)}-${d.slice(5, 7)}-${d.slice(7, 9)}`; // 2023D0101 -> 2023-01-01
    const series = {};
    for (const m of codes) series[m] = {
      arrivals: days.map(t => ds.get({ [vDay.code]: t, [vMuni.code]: m, [vCountry.code]: '0', [vMeas.code]: arrivalsCode })),
      nights: days.map(t => ds.get({ [vDay.code]: t, [vMuni.code]: m, [vCountry.code]: '0', [vMeas.code]: nightsCode })),
    };
    await writeJson('surs-daily.json', { table: T_DAILY, title: meta.title, experimental: true, days: days.map(iso), series, missingMunicipalities: destinations.flatMap(d => d.dailyMunicipalities).filter(c => !vMuni.values.includes(c)) });
    status.push({ id: 'surs-daily', ok: true, records: days.length * codes.length, latestPeriod: iso(days.at(-1)) });
  }

  // --- capacity ------------------------------------------------------------------------
  {
    const meta = await pxMeta(T_CAPACITY);
    const vYear = varOf(meta, /LETO|YEAR/i), vMuni = varOf(meta, /OBČINE|MUNICIP/i), vMeas = varOf(meta, /MERITVE|MEASURE/i);
    const bedCode = vMeas.values[vMeas.valueTexts.findIndex(t => /bedplaces - total/i.test(t))];
    const ds = jsonStat(await pxQuery(T_CAPACITY, { [vMuni.code]: muniCodes, [vMeas.code]: [bedCode], [vYear.code]: '*' }));
    const capacity = Object.fromEntries(muniCodes.map(m => [m, Object.fromEntries(vYear.values.map(y => [y, ds.get({ [vYear.code]: y, [vMuni.code]: m, [vMeas.code]: bedCode })]))]));
    await writeJson('surs-capacity.json', { table: T_CAPACITY, measure: 'Bedplaces - TOTAL', years: vYear.values, capacity });
    status.push({ id: 'surs-capacity', ok: true, latestPeriod: vYear.values.at(-1) });
  }

  // --- regions ----------------------------------------------------------------------------
  {
    const meta = await pxMeta(T_REGION);
    const vReg = varOf(meta, /REGIJA|REGION/i), vGroup = varOf(meta, /SKUPINA|GROUP/i), vCountry = varOf(meta, /DRŽAVA|COUNTRY/i), vMeas = varOf(meta, /MERITVE|MEASURE/i), vMonth = varOf(meta, /MESEC|MONTH/i);
    const arrivalsCode = vMeas.values[vMeas.valueTexts.findIndex(t => /arrival/i.test(t))];
    const nightsCode = vMeas.values[vMeas.valueTexts.findIndex(t => /overnight/i.test(t))];
    const ds = jsonStat(await pxQuery(T_REGION, { [vReg.code]: vReg.values, [vGroup.code]: ['0'], [vCountry.code]: ['0', '1', '2'], [vMeas.code]: [arrivalsCode, nightsCode], [vMonth.code]: '*' }));
    const months = vMonth.values;
    const series = {};
    for (const r of vReg.values) {
      const s = (meas, c) => months.map(t => ds.get({ [vReg.code]: r, [vGroup.code]: '0', [vCountry.code]: c, [vMeas.code]: meas, [vMonth.code]: t }));
      series[r] = { arrivals: { total: s(arrivalsCode, '0'), domestic: s(arrivalsCode, '1'), foreign: s(arrivalsCode, '2') }, nights: { total: s(nightsCode, '0'), domestic: s(nightsCode, '1'), foreign: s(nightsCode, '2') } };
    }
    // occupancy indicators
    const m2 = await pxMeta(T_REGION_IND);
    const vReg2 = varOf(m2, /REGIJA|REGION/i), vMeas2 = varOf(m2, /MERITVE|MEASURE/i), vMonth2 = varOf(m2, /MESEC|MONTH/i);
    const occIdx = vMeas2.valueTexts.findIndex(t => /net occupancy - permanent bedplaces/i.test(t));
    const losIdx = vMeas2.valueTexts.findIndex(t => /average length of stay/i.test(t));
    const pick = [vMeas2.values[occIdx], vMeas2.values[losIdx]].filter(Boolean);
    const ds2 = jsonStat(await pxQuery(T_REGION_IND, { [vReg2.code]: vReg2.values, [vMeas2.code]: pick, [vMonth2.code]: '*' }));
    const indicators = {};
    for (const r of vReg2.values) indicators[r] = {
      occupancyHotelBedsPct: vMonth2.values.map(t => ds2.get({ [vReg2.code]: r, [vMeas2.code]: vMeas2.values[occIdx], [vMonth2.code]: t })),
      avgLengthOfStay: vMonth2.values.map(t => ds2.get({ [vReg2.code]: r, [vMeas2.code]: vMeas2.values[losIdx], [vMonth2.code]: t })),
    };
    await writeJson('surs-regions.json', { tables: [T_REGION, T_REGION_IND], months, names: Object.fromEntries(vReg.values.map((c, i) => [c, vReg.valueTexts[i]])), series, indicatorMonths: vMonth2.values, indicators, indicatorLabels: { occupancyHotelBedsPct: vMeas2.valueTexts[occIdx], avgLengthOfStay: vMeas2.valueTexts[losIdx] } });
    status.push({ id: 'surs-regions', ok: true, latestPeriod: months.at(-1) });
  }

  // --- residents' perception ------------------------------------------------------------
  {
    const meta = await pxMeta(T_SENTIMENT);
    const vYear = varOf(meta, /LETO|YEAR/i), vReg = varOf(meta, /REGIJA|REGION/i), vOp = meta.variables.find(v => v !== vYear && v !== vReg);
    const ds = jsonStat(await pxQuery(T_SENTIMENT, { [vReg.code]: vReg.values, [vOp.code]: vOp.values, [vYear.code]: '*' }));
    const year = vYear.values.at(-1);
    const regions = Object.fromEntries(vReg.values.map((r, i) => [r, { name: vReg.valueTexts[i], answers: Object.fromEntries(vOp.values.map((o, j) => [vOp.valueTexts[j], ds.get({ [vYear.code]: year, [vReg.code]: r, [vOp.code]: o })])) }]));
    await writeJson('surs-sentiment.json', { table: T_SENTIMENT, title: meta.title, question: vOp.text, year, experimental: true, regions });
    status.push({ id: 'surs-sentiment', ok: true, latestPeriod: year });
  }
  return status;
}
