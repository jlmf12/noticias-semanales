// tests/dades.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.NOTICIAS_DATA = 'tests/fixtures/data';
const { setmanes, empreses, errorsSetmana } = await import('../src/lib/dades.js');

test('las semanas de muestra son válidas y salen de la más nueva a la más vieja', () => {
  const s = setmanes();
  assert.deepEqual(s.map((x) => x.week), ['2026-41', '2026-40']);
  for (const x of s) assert.deepEqual(errorsSetmana(x), [], x.week);
});

test('errorsSetmana detecta campos incorrectos', () => {
  const dolenta = structuredClone(setmanes()[0]);
  dolenta.items[0].category = 'weather';
  dolenta.items[1].title = { ca: 'x' };
  dolenta.note = { ca: 'x' };
  assert.equal(errorsSetmana(dolenta).length, 3);
});

test('empresas', () => {
  assert.equal(empreses()[0].name, 'OpenAI');
});

test('los datos REALES también son válidos', () => {
  process.env.NOTICIAS_DATA = 'data';  // dades.js lee el entorno en cada llamada
  try {
    for (const x of setmanes()) assert.deepEqual(errorsSetmana(x), [], x.week);
  } finally {
    process.env.NOTICIAS_DATA = 'tests/fixtures/data';
  }
});

test('errorsSetmana acepta hot y rumor opcionales y exige booleanos si están', async () => {
  const s = JSON.parse(fs.readFileSync('tests/fixtures/data-hot/weeks/2026-42.json', 'utf8'));
  assert.deepEqual(errorsSetmana(s), []);
  const dolenta = structuredClone(s);
  dolenta.items[0].hot = 'sí';
  dolenta.items[1].rumor = 1;
  assert.deepEqual(errorsSetmana(dolenta).sort(), ['2026-42-01: hot', '2026-42-02: rumor']);
});

test('esCalent: manda el booleano hot; sin hot, el umbral de n', async () => {
  const { esCalent } = await import('../src/lib/textos.js');
  assert.equal(esCalent({ n: 1, hot: true }), true);
  assert.equal(esCalent({ n: 9, hot: false }), false);
  assert.equal(esCalent({ n: 3 }), true);
  assert.equal(esCalent({ n: 2 }), false);
  assert.equal(esCalent({ n: 9, hot: true, rumor: true }), false);
  assert.equal(esCalent({ n: 9, rumor: true }), false);
});

test('empresas reales: las nuevas están, con alias, y las anteriores siguen delante', () => {
  process.env.NOTICIAS_DATA = 'data';
  try {
    const e = empreses();
    assert.deepEqual(e.slice(0, 10).map((x) => x.name),
      ['OpenAI', 'Anthropic', 'Google', 'Meta', 'DeepSeek', 'Mistral', 'xAI', 'Microsoft', 'Alibaba', 'NVIDIA']);
    const per = Object.fromEntries(e.map((x) => [x.name, x.aliases]));
    for (const [n, a] of [['Apple', null], ['Amazon', 'aws'], ['ByteDance', 'tiktok'], ['ByteDance', 'doubao'], ['Tencent', 'hunyuan'],
      ['Moonshot', 'kimi'], ['Z.ai', 'zhipu'], ['Z.ai', 'glm'], ['Cursor', 'anysphere'], ['Cognition', 'devin'],
      ['Perplexity', null], ['Hugging Face', null], ['Cerebras', null]]) {
      assert.ok(per[n], n);
      if (a) assert.ok(per[n].includes(a), `${n}: ${a}`);
    }
  } finally {
    process.env.NOTICIAS_DATA = 'tests/fixtures/data';
  }
});
