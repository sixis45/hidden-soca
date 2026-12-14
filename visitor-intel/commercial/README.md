# Commercial (B2B) layer — kept separate from the public dashboard

The public dashboard (`../site/`) stays free, open and limited to openly licensed data. Anything that
depends on partner data, paid licences or per-customer delivery lives here and is **never** deployed
with the public site.

## What exists now

- `build-partner-export.mjs` — per-destination CSV extracts (monthly SURS by municipality; daily SURS
  joined with weather). A prototype of the "data pack" deliverable.
  `node commercial/build-partner-export.mjs bled` → `commercial/out/bled/` (git-ignored).

## Product directions

| Customer | Offer | Needs |
|---|---|---|
| Municipalities (Bled, Bohinj, Bovec, Kranjska Gora…) | Visitor-pressure dashboard incl. day visitors; alerts before peak days; carrying-capacity reporting | Their own parking-system / counter / ticketing data under a data-sharing agreement |
| Tourism boards (Turizem Bled, Soča Valley TB, LTO Bohinj) | Weekly market reports, source-market trends, forecast of next 14 days | Licensed access to the ObiskoMeter / counter data; forecast model |
| Hotels & accommodation | Demand outlook for their municipality vs. competitors' area | Only open data + forecast; per-client delivery |
| Parking operators | Occupancy history, pricing analytics, guidance signs | Their occupancy feed; storage (the first point where a database is genuinely needed) |
| Regional boards (Julian Alps, RRA Gorenjska) | Regional comparisons, sustainability KPIs | Open data + partner feeds |

## Licence gates before charging money

- **Open-Meteo**: free API is non-commercial only → buy an API plan or self-host the open-source server.
- **Basemap tiles**: the dashboard uses the OpenStreetMap Foundation's standard tiles, which its tile usage
  policy allows for light use only (CARTO's keyless basemaps now require an API key) → for a paid or
  high-traffic product, buy a tile plan (MapTiler, Stadia, CARTO) or self-host vector tiles (e.g. Protomaps).
- **LPT and TNP parking pages**: no open licence → obtain written permission or a feed.
- **Bled ObiskoMeter**: all rights reserved → partnership with Turizem Bled.
- **SURS, Eurostat, ARSO, DRSI/OPSI, OSM data (ODbL)**: commercial reuse allowed with attribution
  (ODbL share-alike applies to derived *databases* built from OSM data).

## Architecture when it grows

Keep the public pipeline as-is (JSON files on static hosting, no database). Add a separate private
repository or service for partner data with: object storage (e.g. Cloudflare R2 free tier) for raw
snapshots → a small Postgres/SQLite (D1) only once occupancy history must be queried → per-customer
API keys. Authentication belongs there, not in the public dashboard.
