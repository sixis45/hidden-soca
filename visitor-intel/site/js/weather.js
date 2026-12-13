// Live weather from Open-Meteo, fetched by the visitor's browser (one request for all points).
// Falls back to the ARSO station snapshot captured by the pipeline.
export async function liveWeather(destinations) {
  const lat = destinations.map(d => d.weatherPoint.lat).join(','), lon = destinations.map(d => d.weatherPoint.lon).join(',');
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,precipitation,wind_speed_10m,is_day&timezone=Europe%2FLjubljana`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
  const j = await res.json();
  const arr = Array.isArray(j) ? j : [j];
  const fetchedAt = new Date().toISOString();
  return Object.fromEntries(destinations.map((d, i) => [d.id, { ...arr[i].current, fetchedAt, elevation: arr[i].elevation }]));
}
