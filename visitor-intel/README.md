# Slovenia Visitor Intelligence

An open-data tourism intelligence dashboard for **Soča Valley, Postojna & Karst, Ljubljana, Bled,
Bohinj, Kranjska Gora and the Gorenjska region**: where visitors are, how numbers change over time,
and what parking, traffic and weather look like. Built only from sources that are publicly accessible
and allowed to be reused, and honest about what does not exist.

**Every figure carries a label:** `Live` (fetched by your browser now) · `Snapshot` (captured by the
pipeline at a stated time) · `Historical` (official statistics for a past period) · `Estimate`
(calculated by this site from history, never a measurement) · `Unavailable`.

## What it shows

| Page | Content |
|---|---|
| `index.html` (Map) | Leaflet + OpenStreetMap map with destination markers coloured by visitor intensity (latest recorded day, or the seasonal expectation for today), live weather, parking snapshots (Ljubljana LPT, Triglav NP), optional layer of all mapped car parks, national seasonality charts |
| `destination.html?id=…` | KPIs, monthly trends (domestic/foreign), seasonal comparison by year, year-on-year change, daily flow vs. last year, weekday pattern, top source markets, bed utilisation, weather correlation, OSM car parks, DRSI traffic counts, residents' perception of crowding, data-availability table |
| `sources.html` | Source catalogue with URL, data type, update frequency, access method, licence, coverage, verified accessibility, **reliability grade**, pipeline status, and the list of missing data and limitations |

## Data sources (summary — full detail in [`docs/SOURCES.md`](docs/SOURCES.md))

| Source | Used for | Label |
|---|---|---|
| SURS PxWeb API — 2164466S monthly by municipality & country | Trends, YoY, source markets | Historical |
| SURS PxWeb API — 2186103S **daily** by municipality (experimental, ~1 week lag) | Intensity indicator, daily flow, weather correlation, seasonal baseline | Historical / Estimate |
| SURS — capacity 2164527S, regions 2164439S/2164445S, residents' perception 0307304S | Bed utilisation, Gorenjska, sentiment | Historical |
| Eurostat tour_occ_nim/arm/nin3 | National cross-check, EU comparison | Historical |
| Open-Meteo forecast (browser) + archive (pipeline) | Live weather, weather history | Live / Historical |
| ARSO automatic stations XML | Station observation fallback | Snapshot |
| OpenStreetMap via Overpass | Car park inventory (supply) | Historical |
| JP LPT occupancy page | Ljubljana free spaces | Snapshot |
| Triglav National Park pages | Free spots at Vrata, Mangart road (Lepena when shown) | Snapshot |
| DRSI PLDP via OPSI | Annual average daily traffic at counting sites | Historical |

**Not available / not integrated:** real-time visitor counts anywhere; day visitors; Bled ObiskoMeter
(all rights reserved — linked only); live traffic (NCUP DATEX II needs registration; promet.si did not
answer automated requests); parking occupancy for Bled, Bohinj, Kranjska Gora, Bovec, Kobarid, Tolmin,
Postojna; attraction ticketing; Google Popular Times (no permitted API).

## Architecture (≈ €0/month)

```
GitHub Actions (cron)                         GitHub Pages (static)
 ├─ visitor-intel-data.yml  daily  ─────────▶  visitor-intel/site/data/*.json  (committed)
 │    pipeline/fetch-all.mjs  (Node 22, no deps)
 │    pipeline/sources/pldp.py (openpyxl)
 └─ deploy.yml  every 30 min 06–22 CET ─────▶  /hidden-soca/intel/  (+ fresh parking/ARSO snapshot)
Browser ──▶ api.open-meteo.com (live weather), tile.openstreetmap.org (map tiles)
```

- No framework, no build step, no database, no accounts. Leaflet 1.9.4, Chart.js 4 and the Inter font are vendored in
  `site/vendor/`.
- Each source adapter fails independently; the last good file is kept and the failure appears in
  `status.json` and on the Sources page.
- Requests are rate-limited (SURS ≈ 1 request/s), identified with a descriptive User-Agent, and made
  once per pipeline run, never once per page view.

```
visitor-intel/
  site/                 public static dashboard (deployable as-is)
    config/             destinations.json, sources.json (catalogue = single source of truth)
    data/               generated JSON (do not edit)
    js/ css/ vendor/
  pipeline/             fetch-all.mjs + sources/*.mjs, pldp.py, probe*.mjs, build-docs.mjs
  data/probe/           raw results of the source-accessibility investigation
  commercial/           B2B prototype (partner exports) — never deployed with the public site
  docs/SOURCES.md       generated source catalogue
```

## Run locally

```bash
node visitor-intel/pipeline/fetch-all.mjs            # all sources (or: fetch-all.mjs surs,live)
pip install openpyxl && python3 -I visitor-intel/pipeline/sources/pldp.py visitor-intel/site/data
node visitor-intel/pipeline/build-docs.mjs            # regenerate docs/SOURCES.md
cd visitor-intel/site && python3 -m http.server 8000  # open http://localhost:8000
```

## Adding a destination

Add an entry to `site/config/destinations.json` (SURS municipality codes from table 2164466S, a weather
point, OSM search circles). The pipeline and pages pick it up automatically.

## Known limitations

See the **Sources & limits** page. The biggest ones: official statistics count overnight guests only,
the daily series is experimental and ~1 week old, intensity is relative to each destination's own history,
and parking snapshots are only as fresh as the last scheduled deploy.
