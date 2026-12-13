// Chart.js defaults and small helpers shared by pages.
export const C = { s1: '#257de0', s2: '#f47230', s3: '#00b894', ink: '#191919', ink2: '#555550', grid: '#ecebe6', ramp: ['#84b9f3', '#519ced', '#2370cd', '#1757ac', '#0e3d7e'] };
export function setup() {
  const Chart = window.Chart;
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.font.size = 12;
  Chart.defaults.color = C.ink2;
  Chart.defaults.borderColor = C.grid;
  Chart.defaults.maintainAspectRatio = false;
  Chart.defaults.animation = false;
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.boxHeight = 8;
  Chart.defaults.plugins.legend.align = 'start';
  Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(25,25,25,.92)';
  Chart.defaults.plugins.tooltip.padding = 9;
  Chart.defaults.plugins.tooltip.boxPadding = 4;
  Chart.defaults.elements.line.borderWidth = 2;
  Chart.defaults.elements.line.tension = 0.25;
  Chart.defaults.elements.point.radius = 0;
  Chart.defaults.elements.point.hoverRadius = 5;
  Chart.defaults.elements.bar.borderRadius = 4;
  Chart.defaults.interaction = { mode: 'index', intersect: false };
}
export const numTick = v => Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.abs(v) >= 1e3 ? Math.round(v / 1e3) + 'k' : v;
export const yAxis = (extra = {}) => ({ beginAtZero: true, grid: { color: C.grid }, border: { display: false }, ticks: { callback: numTick }, ...extra });
export const xAxis = (extra = {}) => ({ grid: { display: false }, border: { color: '#cfccc3' }, ticks: { maxRotation: 0, autoSkipPadding: 14 }, ...extra });
export const tooltipNum = ctx => `${ctx.dataset.label}: ${ctx.parsed.y == null ? '—' : ctx.parsed.y.toLocaleString('en-GB', { maximumFractionDigits: 1 })}`;
export function tableView(headers, rows, caption) {
  return `<details class="table-view"><summary>Show as table</summary><div class="table-scroll"><table>${caption ? `<caption class="tiny faint" style="text-align:left;padding:.3rem .5rem">${caption}</caption>` : ''}<thead><tr>${headers.map((h, i) => `<th${i ? ' class="r"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${i ? ' class="r num"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}
