// Regenera el índice de semanas del README. Solo en local (`npm run index`).
import fs from 'node:fs';
import { setmanes } from '../src/lib/dades.js';

const linies = setmanes().map(
  (s) =>
    `- [${s.week} · ${s.from} – ${s.to}](semana/${s.week}/) — ${s.items[0]?.title.es ?? ''}`,
);
const cos = linies.length ? `${linies.join('\n')}\n` : '';
const r = fs.readFileSync('README.md', 'utf8');
if (!/<!-- index -->[\s\S]*<!-- \/index -->/.test(r)) {
  throw new Error('README.md no tiene los marcadores <!-- index --> / <!-- /index -->');
}
fs.writeFileSync(
  'README.md',
  r.replace(/<!-- index -->[\s\S]*<!-- \/index -->/, () => `<!-- index -->\n${cos}<!-- /index -->`),
);
