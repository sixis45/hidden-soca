// Shared helpers for the data pipeline. Node 22+, no dependencies.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT_DIR = join(ROOT, 'site', 'data');
export const UA = 'SloveniaVisitorIntel/0.1 (+https://github.com/sixis45/hidden-soca; open-data dashboard)';
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function http(url, { method = 'GET', body, headers = {}, timeout = 45000, retries = 3, as = 'json' } = {}) {
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, { method, body, headers: { 'User-Agent': UA, ...headers }, signal: AbortSignal.timeout(timeout) });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) { const e = new Error(`HTTP ${res.status}`); e.fatal = true; throw e; }
      return as === 'json' ? await res.json() : await res.text();
    } catch (e) {
      lastErr = e;
      if (e.fatal) break;
      await sleep(2000 * 2 ** i);
    }
  }
  throw new Error(`${url.slice(0, 120)}: ${lastErr?.cause?.code ?? lastErr?.message}`);
}

export async function readJson(path, fallback = null) {
  try { return JSON.parse(await readFile(path, 'utf8')); } catch { return fallback; }
}
export async function writeJson(name, data) {
  const p = join(OUT_DIR, name);
  await mkdir(dirname(p), { recursive: true });
  await writeFile(p, JSON.stringify(data));
  return p;
}
export async function loadDestinations() {
  return (await readJson(join(ROOT, 'site', 'config', 'destinations.json'))).destinations;
}

// Minimal JSON-stat 2.0 reader: returns get(coords) where coords maps dimension id -> category code.
export function jsonStat(ds) {
  const ids = ds.id, size = ds.size;
  const idx = ids.map(id => ds.dimension[id].category.index);
  const strides = ids.map((_, i) => size.slice(i + 1).reduce((a, b) => a * b, 1));
  const values = Array.isArray(ds.value) ? ds.value : (() => { const n = size.reduce((a, b) => a * b, 1); const a = new Array(n).fill(null); for (const [k, v] of Object.entries(ds.value)) a[+k] = v; return a; })();
  const codes = id => Object.entries(ds.dimension[id].category.index).sort((a, b) => a[1] - b[1]).map(([c]) => c);
  const labels = id => ds.dimension[id].category.label ?? {};
  const get = coords => {
    let off = 0;
    for (let i = 0; i < ids.length; i++) {
      const c = coords[ids[i]];
      const p = c === undefined ? 0 : idx[i][c];
      if (p === undefined) return null;
      off += p * strides[i];
    }
    const v = values[off];
    return v === undefined ? null : v;
  };
  return { get, codes, labels, ids };
}

// SURS PxWeb query -> JSON-stat 2.0
export async function pxQuery(table, selections) {
  const body = JSON.stringify({
    query: Object.entries(selections).filter(([, v]) => v !== '*').map(([code, values]) => ({ code, selection: { filter: 'item', values } })),
    response: { format: 'json-stat2' },
  });
  const ds = await http(`https://pxweb.stat.si/SiStatData/api/v1/en/Data/${table}.px`, { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, timeout: 90000 });
  await sleep(1200); // SURS rate limit is ~30 requests / 10 s; stay well below
  return ds;
}
export async function pxMeta(table) {
  const m = await http(`https://pxweb.stat.si/SiStatData/api/v1/en/Data/${table}.px`);
  await sleep(800);
  return m;
}

export function pearson(xs, ys) {
  const pts = xs.map((x, i) => [x, ys[i]]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  const n = pts.length;
  if (n < 10) return { r: null, n };
  const mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  return { r: sxx && syy ? +(sxy / Math.sqrt(sxx * syy)).toFixed(3) : null, n };
}
export const round = (v, d = 1) => v == null || !Number.isFinite(v) ? null : +v.toFixed(d);
export const stripTags = html => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/\s+/g, ' ').trim();
