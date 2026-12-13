# Source catalogue

_Generated from `site/config/sources.json` by `pipeline/build-docs.mjs` — edit the JSON, not this file._

Accessibility was verified by automated probes run from a GitHub Actions runner on 2026-12-13 (raw results in `data/probe/`). The live reliability grade for each source is shown on the dashboard's **Sources & limits** page.

## Integrated

### SURS — Tourist arrivals and overnight stays by municipality (monthly)

| | |
|---|---|
| **Publisher** | Statistical Office of the Republic of Slovenia (SURS) |
| **URL** | https://pxweb.stat.si/SiStatData/pxweb/en/Data/-/2164466S.px |
| **Data type** | Arrivals and overnight stays in registered accommodation; total / domestic / foreign and 53 source countries |
| **Update frequency** | Monthly (about 5–6 weeks after the reference month) |
| **API / download method** | PxWeb REST API — POST https://pxweb.stat.si/SiStatData/api/v1/en/Data/2164466S.px (json-stat2) |
| **Licence** | SURS open data — free reuse with source attribution ("Vir: SURS") |
| **Geographic coverage** | All 212 municipalities, 2020-01 → latest month |
| **Actually accessible? (verified)** | Accessible. 200 OK, JSON-stat returned; latest period 2026M10. |
| **Shown as** | historical |
| **Integrated** | Yes |
| **Caveats** | Counts registered overnight guests only. Day visitors (a large share at Bled, Vintgar, Postojna Cave, Soča gorges) are not included. Small municipalities can have confidential (suppressed) cells. |

### SURS — Arrivals and overnight stays by municipality (daily, experimental)

| | |
|---|---|
| **Publisher** | SURS |
| **URL** | https://pxweb.stat.si/SiStatData/pxweb/en/Data/-/2186103S.px |
| **Data type** | Daily arrivals and overnight stays (from the eTurizem guest-registration system) |
| **Update frequency** | Weekly; latest day is typically ~7 days old |
| **API / download method** | PxWeb REST API — POST .../Data/2186103S.px (json-stat2) |
| **Licence** | SURS open data — attribution |
| **Geographic coverage** | 48 tourism municipalities + Slovenia total, 2023-01-01 → latest week. Includes Bled, Bohinj, Bovec, Kobarid, Tolmin, Kranjska Gora, Ljubljana, Postojna, Sežana. Divača is NOT covered. |
| **Actually accessible? (verified)** | Accessible. 1,436 days (2023-01-01 → 2026-12-06) at the time of the probe. |
| **Shown as** | historical |
| **Integrated** | Yes |
| **Caveats** | Flagged by SURS as experimental statistics; values may be revised. Closest thing to a near-real-time visitor signal that is openly published — but it is still about a week behind and counts overnight guests only. |

### SURS — Accommodation capacity (bedplaces) by municipality

| | |
|---|---|
| **Publisher** | SURS |
| **URL** | https://pxweb.stat.si/SiStatData/pxweb/en/Data/-/2164527S.px |
| **Data type** | Bedplaces (total, permanent) and accommodation units |
| **Update frequency** | Annual |
| **API / download method** | PxWeb REST API |
| **Licence** | SURS open data — attribution |
| **Geographic coverage** | All municipalities, 2019 → latest year |
| **Actually accessible? (verified)** | Accessible. |
| **Shown as** | historical |
| **Integrated** | Yes |
| **Caveats** | Used to compute a bed-utilisation ratio (overnight stays ÷ bedplace-days). Not the same as SURS's official occupancy rate. |

### SURS — Tourism by statistical region (monthly) and occupancy indicators

| | |
|---|---|
| **Publisher** | SURS |
| **URL** | https://pxweb.stat.si/SiStatData/pxweb/en/Data/-/2164439S.px |
| **Data type** | Arrivals, overnight stays, net bed occupancy in hotels, average length of stay |
| **Update frequency** | Monthly |
| **API / download method** | PxWeb REST API (tables 2164439S, 2164445S) |
| **Licence** | SURS open data — attribution |
| **Geographic coverage** | 12 statistical regions incl. Gorenjska, Goriška, Primorsko-notranjska, Osrednjeslovenska; 2019 → latest |
| **Actually accessible? (verified)** | Accessible. |
| **Shown as** | historical |
| **Integrated** | Yes |
| **Caveats** | Region totals, not a sum of the destinations on this site. |

### SURS — Residents' opinion: too many tourists in their municipality (experimental)

| | |
|---|---|
| **Publisher** | SURS |
| **URL** | https://pxweb.stat.si/SiStatData/pxweb/en/Data/-/0307304S.px |
| **Data type** | Survey shares (%) by statistical region |
| **Update frequency** | Annual |
| **API / download method** | PxWeb REST API |
| **Licence** | SURS open data — attribution |
| **Geographic coverage** | Statistical regions, 2025 |
| **Actually accessible? (verified)** | Accessible; one survey year (2025) published. |
| **Shown as** | historical |
| **Integrated** | Yes |
| **Caveats** | Perceived crowding, at regional level only. A useful social-carrying-capacity signal, not a visitor count. |

### Eurostat — Tourist accommodation occupancy (tour_occ_*)

| | |
|---|---|
| **Publisher** | Eurostat (European Commission) |
| **URL** | https://ec.europa.eu/eurostat/databrowser/view/tour_occ_nim/default/table |
| **Data type** | Monthly national arrivals/nights; annual nights by NUTS 3 region; cross-country comparison |
| **Update frequency** | Monthly (national), annual (NUTS 3) |
| **API / download method** | Eurostat dissemination API — https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{dataset} |
| **Licence** | CC BY 4.0 (Eurostat reuse policy) |
| **Geographic coverage** | Slovenia national; NUTS 3 SI038, SI041–SI044; AT/HR/IT for comparison |
| **Actually accessible? (verified)** | Accessible. 200 OK, JSON-stat. |
| **Shown as** | historical |
| **Integrated** | Yes |
| **Caveats** | Same underlying source as SURS (SURS reports to Eurostat), so it is a consistency check and EU comparison, not independent evidence. |

### Open-Meteo — Current weather (forecast API) and historical archive (ERA5)

| | |
|---|---|
| **Publisher** | Open-Meteo.com |
| **URL** | https://open-meteo.com/ |
| **Data type** | Current temperature, weather code, precipitation, wind; daily mean/max temperature, precipitation, sunshine since 2020 |
| **Update frequency** | Live: 15-minute model updates. Archive: daily, ~5-day lag |
| **API / download method** | Live: https://api.open-meteo.com/v1/forecast (called from the visitor's browser). History: https://archive-api.open-meteo.com/v1/archive (pipeline) |
| **Licence** | Data CC BY 4.0. Free API for non-commercial use only — a commercial (B2B) product needs an Open-Meteo API subscription or self-hosting |
| **Geographic coverage** | Global grid; one point per destination |
| **Actually accessible? (verified)** | Accessible from the runner. Browser calls are CORS-enabled. |
| **Shown as** | live |
| **Integrated** | Yes |
| **Caveats** | Model/reanalysis values for a grid cell, not a station measurement. Mountain valleys can differ from the cell average. |

### ARSO — Automatic weather station observations

| | |
|---|---|
| **Publisher** | Slovenian Environment Agency (ARSO) |
| **URL** | https://meteo.arso.gov.si/uploads/probase/www/observ/surface/text/sl/observationAms_si_latest.xml |
| **Data type** | Latest temperature, humidity, wind, sky condition per station |
| **Update frequency** | Every 30 minutes at source; captured once per pipeline run on this site |
| **API / download method** | Public XML feed (documented at https://meteo.arso.gov.si/uploads/meteo/help/sl/xml_service.html) |
| **Licence** | ARSO data may be reused with attribution (see ARSO copyright notice) |
| **Geographic coverage** | All automatic stations in Slovenia; nearest station per destination |
| **Actually accessible? (verified)** | Accessible. 200 OK. |
| **Shown as** | snapshot |
| **Integrated** | Yes |
| **Caveats** | Shown as a timestamped snapshot because the feed is captured by the pipeline, not on page load. |

### OpenStreetMap — Mapped car parks (amenity=parking)

| | |
|---|---|
| **Publisher** | OpenStreetMap contributors |
| **URL** | https://www.openstreetmap.org/ |
| **Data type** | Location, name, capacity tag, fee tag of car parks |
| **Update frequency** | Continuous at source; refreshed once per pipeline run |
| **API / download method** | Overpass API (overpass-api.de, with mirror fallback) |
| **Licence** | ODbL 1.0 — © OpenStreetMap contributors |
| **Geographic coverage** | Search radius around each destination |
| **Actually accessible? (verified)** | Intermittent: the main Overpass server answered 502 'at capacity' during the first probe; a mirror fallback is built in and the last good copy is kept if all fail. |
| **Shown as** | historical |
| **Integrated** | Yes |
| **Caveats** | Supply, not occupancy. Many car parks have no capacity tag, so tagged capacity understates real supply. |

### JP LPT — Ljubljana car park occupancy page

| | |
|---|---|
| **Publisher** | Javno podjetje Ljubljanska parkirišča in tržnice (City of Ljubljana) |
| **URL** | https://www.lpt.si/parkirisca/informacije-za-parkiranje/prikaz-zasedenosti-parkirisc |
| **Data type** | Free spaces and capacity for daily users per car park/garage, status text |
| **Update frequency** | Near-real-time at source (page shows 'last refreshed' time) |
| **API / download method** | No API. Public HTML page (no login); robots.txt allows all crawling. Read once per pipeline run. |
| **Licence** | No open-data licence stated. Used with attribution for a non-commercial public dashboard; ask LPT for a feed/permission before any commercial use |
| **Geographic coverage** | ~30 LPT car parks and garages in Ljubljana |
| **Actually accessible? (verified)** | Accessible. Values parsed successfully (e.g. 31 car parks). |
| **Shown as** | snapshot |
| **Integrated** | Yes |
| **Caveats** | Snapshot age depends on the pipeline schedule. Page layout changes will break parsing (the pipeline then reports an error instead of guessing). |

### Triglav National Park — Free parking spots (Vrata, Mangart road, Lepena)

| | |
|---|---|
| **Publisher** | Javni zavod Triglavski narodni park |
| **URL** | https://www.tnp.si/en/visiting-park/latest/ |
| **Data type** | Number of free parking spots at three managed car parks; road closure notices |
| **Update frequency** | Near-real-time at source |
| **API / download method** | No API. Public HTML pages; read once per pipeline run. |
| **Licence** | No open-data licence stated; attribution given; ask TNP before commercial use |
| **Geographic coverage** | Vrata valley (Kranjska Gora), Mangart road and Lepena valley (Bovec / Soča Valley) |
| **Actually accessible? (verified)** | Accessible. Counters present (e.g. Mangart 89, Vrata 0 with winter road closure). |
| **Shown as** | snapshot |
| **Integrated** | Yes |
| **Caveats** | Out of season the roads are closed and counters are not meaningful; the closure note is shown alongside. |

### DRSI — Annual average daily traffic (PLDP) at counting sites

| | |
|---|---|
| **Publisher** | Slovenian Infrastructure Agency (DRSI), Ministry of Infrastructure |
| **URL** | https://podatki.gov.si/dataset/pldp-karte-prometnih-obremenitev |
| **Data type** | Average daily vehicles per counting site, by vehicle class |
| **Update frequency** | Annual |
| **API / download method** | OPSI CKAN API (package_show) → yearly XLSX download |
| **Licence** | Published on the national open-data portal (OPSI); no specific licence field set — OPSI terms allow free reuse with attribution |
| **Geographic coverage** | State road network; ~1,000 counting sites |
| **Actually accessible? (verified)** | Accessible. Latest file: 2025. |
| **Shown as** | historical |
| **Integrated** | Yes |
| **Caveats** | Annual averages: show road load, not today's congestion. Motorway sites mostly carry transit traffic. |

## Investigated, not integrated

### Turizem Bled — ObiskoMeter (Lake Bled visitor indicator)

| | |
|---|---|
| **Publisher** | Turizem Bled |
| **URL** | https://www.bled.si/obiskometer/ |
| **Data type** | Estimated visitors at Lake Bled in the last hour and today; forecast; stated carrying capacity ~12,000 |
| **Update frequency** | Hourly (at source) |
| **API / download method** | None published. The widget's source code states that copying or reuse without written permission of Turizem Bled is prohibited. |
| **Licence** | All rights reserved |
| **Geographic coverage** | Lake Bled |
| **Actually accessible? (verified)** | Page is public, but no licensed data access. Not integrated; linked instead. |
| **Shown as** | unavailable |
| **Integrated** | No |
| **Caveats** | Best existing near-real-time visitor signal for Bled. Integration requires an agreement with Turizem Bled (natural first B2B partner). |

### promet.si / NCUP — National traffic information (DARS/DRSI)

| | |
|---|---|
| **Publisher** | DARS / DRSI — National Traffic Management Centre |
| **URL** | https://www.ncup.si/en |
| **Data type** | Live traffic events, closures, counter data, travel times |
| **Update frequency** | Real-time |
| **API / download method** | DATEX II feeds via the National Access Point (NCUP) — free registration required |
| **Licence** | Terms accepted at NCUP registration |
| **Geographic coverage** | Slovenian motorways and state roads |
| **Actually accessible? (verified)** | www.promet.si timed out from the (US-based) GitHub runner; b2b.promet.si and opendata.si do not resolve. NCUP site reachable; DATEX II access needs an account. |
| **Shown as** | unavailable |
| **Integrated** | No |
| **Caveats** | Highest-value missing source for live congestion. Next step: register at NCUP, store credentials as a GitHub Actions secret, add a DATEX II adapter. |

### OPSI — Municipal car park registers (e.g. Mestna občina Ljubljana)

| | |
|---|---|
| **Publisher** | Municipalities via podatki.gov.si |
| **URL** | https://podatki.gov.si/dataset?q=parkiri%C5%A1%C4%8Da |
| **Data type** | Static car park lists |
| **Update frequency** | Irregular (Ljubljana dataset last modified 2021) |
| **API / download method** | CKAN API, CSV/SHP/ZIP downloads |
| **Licence** | OPSI open data |
| **Geographic coverage** | 32 municipalities — none of Bled, Bohinj, Bovec, Kobarid, Tolmin, Kranjska Gora or Postojna publish one |
| **Actually accessible? (verified)** | Accessible, but no dataset covers the target destinations except Ljubljana; OSM is used instead. |
| **Shown as** | unavailable |
| **Integrated** | No |
| **Caveats** | No municipal occupancy feeds were found on OPSI (search 'parkirišča zasedenost' → 0 results). |

### Slovenian Tourist Board (STO) — research and analysis

| | |
|---|---|
| **Publisher** | Slovenska turistična organizacija |
| **URL** | https://www.slovenia.info/en/business/research-and-analysis |
| **Data type** | Reports, surveys, SURS-based summaries |
| **Update frequency** | Irregular |
| **API / download method** | None — PDF reports and SURS-derived summaries |
| **Licence** | Not stated |
| **Geographic coverage** | National / macro-destinations |
| **Actually accessible? (verified)** | Page accessible; no machine-readable data found. |
| **Shown as** | unavailable |
| **Integrated** | No |
| **Caveats** | Its statistics come from SURS, which is integrated directly. |

### Triglav National Park — Visitor monitoring (automatic counters)

| | |
|---|---|
| **Publisher** | Javni zavod Triglavski narodni park |
| **URL** | https://www.tnp.si/en/visiting-park/latest/visitor-monitoring/ |
| **Data type** | Visitor counter results (reports) |
| **Update frequency** | Irregular |
| **API / download method** | None found |
| **Licence** | Not stated |
| **Geographic coverage** | Selected trails in the national park |
| **Actually accessible? (verified)** | Page accessible; no machine-readable counter data found in the page. |
| **Shown as** | unavailable |
| **Integrated** | No |
| **Caveats** | Counter data exists at TNP; obtaining it would need a data-sharing agreement. |

### Google Maps Platform (Popular Times / traffic)

| | |
|---|---|
| **Publisher** | Google |
| **URL** | https://developers.google.com/maps |
| **Data type** | — |
| **Update frequency** | — |
| **API / download method** | Places API has no 'popular times' field; live traffic is only available inside Google-rendered maps |
| **Licence** | Google Maps Platform Terms prohibit scraping, caching and extracting data for use outside Google Maps |
| **Geographic coverage** | — |
| **Actually accessible? (verified)** | Not used: no permitted API returns visitor or busyness counts; paid usage would also break the zero-cost goal. |
| **Shown as** | unavailable |
| **Integrated** | No |
| **Caveats** | Map tiles are OpenStreetMap instead. |
