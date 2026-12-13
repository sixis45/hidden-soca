// Generates docs/SOURCES.md from site/config/sources.json so the catalogue has one source of truth.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT } from './lib.mjs';
const cat = JSON.parse(await readFile(join(ROOT, 'site', 'config', 'sources.json'), 'utf8'));
const row = s => `### ${s.name}\n\n| | |\n|---|---|\n` + [
  ['Publisher', s.publisher], ['URL', s.url], ['Data type', s.dataType], ['Update frequency', s.updateFrequency], ['API / download method', s.api],
  ['Licence', s.licence], ['Geographic coverage', s.coverage], ['Actually accessible? (verified)', s.verified], ['Shown as', s.label], ['Integrated', s.integrated ? 'Yes' : 'No'], ['Caveats', s.caveats ?? ''],
].map(([k, v]) => `| **${k}** | ${String(v).replace(/\|/g, '\\|')} |`).join('\n') + '\n';
const md = `# Source catalogue\n\n_Generated from \`site/config/sources.json\` by \`pipeline/build-docs.mjs\` — edit the JSON, not this file._\n\nAccessibility was verified by automated probes run from a GitHub Actions runner on 2026-12-13 (raw results in \`data/probe/\`). The live reliability grade for each source is shown on the dashboard's **Sources & limits** page.\n\n## Integrated\n\n${cat.sources.filter(s => s.integrated).map(row).join('\n')}\n## Investigated, not integrated\n\n${cat.sources.filter(s => !s.integrated).map(row).join('\n')}`;
await writeFile(join(ROOT, 'docs', 'SOURCES.md'), md);
console.log('wrote docs/SOURCES.md');
