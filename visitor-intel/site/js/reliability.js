// Source reliability indicator. Transparent scoring from catalogue attributes plus the
// result of the latest pipeline run. Weights are deliberately simple so they can be audited.
const METHOD = { api: 1, feed: 0.85, download: 0.75, page: 0.4, none: 0 };
const TIMELY = [[/real-time|15-minute|every 30|near-real-time/i, 1], [/weekly|daily/i, 0.8], [/monthly/i, 0.6], [/annual|irregular/i, 0.35]];
export function reliability(src, statusEntries) {
  if (!src.integrated) return { grade: 'X', score: null, label: 'Not integrated', factors: [] };
  const timely = TIMELY.find(([re]) => re.test(src.updateFrequency))?.[1] ?? 0.4;
  const runs = statusEntries.filter(Boolean);
  const runOk = runs.length ? runs.filter(s => s.ok).length / runs.length : 0.5;
  const factors = [
    ['Official publisher', src.official ? 1 : 0.6, 0.25],
    ['Licence clarity', src.licenceClarity ?? 0, 0.25],
    ['Access method', METHOD[src.method] ?? 0, 0.2],
    ['Timeliness', timely, 0.1],
    ['Last pipeline run', runOk, 0.2],
  ];
  const score = factors.reduce((a, [, v, w]) => a + v * w, 0);
  const grade = score >= 0.85 ? 'A' : score >= 0.7 ? 'B' : score >= 0.5 ? 'C' : 'D';
  return { grade, score, label: { A: 'High', B: 'Good', C: 'Use with care', D: 'Fragile' }[grade], factors };
}
