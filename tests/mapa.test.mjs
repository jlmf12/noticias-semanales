// tests/mapa.test.mjs — mapa de calor empresa × semana y agrupación por mes (puros).
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NOTICIAS_DATA = 'tests/fixtures/data';
const { setmanes, empreses, mesDeSetmana, agrupaPerMes } = await import('../src/lib/dades.js');
const { mapaCalor } = await import('../src/lib/mapa.js');
const { T, nomMes } = await import('../src/lib/textos.js');

const S = (week, from, to, items = []) => ({ week, from, to, items });
const L = (company, title, is_release = true) => ({ company, is_release, title: { ca: title, es: title, en: title } });

test('una semana es del mes de su JUEVES (ISO): ninguna semana se parte', () => {
  assert.equal(mesDeSetmana(S('2026-36', '2026-08-31', '2026-09-06')), '2026-09');
  assert.equal(mesDeSetmana(S('2026-35', '2026-08-24', '2026-08-30')), '2026-08');
  assert.equal(mesDeSetmana(S('2026-40', '2026-09-28', '2026-10-04')), '2026-10');
  assert.equal(mesDeSetmana(S('2026-53', '2026-12-28', '2027-01-03')), '2026-12');
  assert.equal(mesDeSetmana(S('2027-01', '2027-01-04', '2027-01-10')), '2027-01');
});

test('agrupaPerMes: del mes más nuevo al más viejo', () => {
  const ss = [
    S('2026-41', '2026-10-05', '2026-10-11'), S('2026-40', '2026-09-28', '2026-10-04'),
    S('2026-39', '2026-09-21', '2026-09-27'), S('2026-36', '2026-08-31', '2026-09-06'),
    S('2026-35', '2026-08-24', '2026-08-30'),
  ];
  const g = agrupaPerMes(ss);
  assert.deepEqual(g.map((m) => m.mes), ['2026-10', '2026-09', '2026-08']);
  assert.deepEqual(g.map((m) => m.setmanes.map((s) => s.week)), [['2026-41', '2026-40'], ['2026-39', '2026-36'], ['2026-35']]);
  assert.deepEqual(agrupaPerMes([]), []);
});

test('nomMes: «OCTUBRE 2026» en español', () => {
  assert.equal(nomMes('2026-10'), 'OCTUBRE 2026');
  assert.equal(nomMes('2027-01'), 'ENERO 2027');
  assert.equal(nomMes('2026-08'), 'AGOSTO 2026');
});

test('mapa: filas = empresas con algún lanzamiento, columnas de la más vieja a la más nueva', () => {
  const m = mapaCalor(setmanes(), empreses());
  assert.deepEqual(m.columnes.map((c) => c.week), ['2026-40', '2026-41']);
  assert.deepEqual(m.files.map((f) => f.name), ['OpenAI', 'Anthropic']);
  for (const f of m.files) assert.equal(f.caselles.length, 2);
  const [openai, anthropic] = m.files;
  assert.deepEqual(openai.caselles.map((c) => c.n), [1, 0]);
  assert.deepEqual(anthropic.caselles.map((c) => c.n), [0, 1]);
  assert.deepEqual(anthropic.caselles.map((c) => c.idx), [0, 1]);
});

test('mapa: recuento por casilla, nivel 0/1/2/3+ y aria-label en español', () => {
  const ss = [
    S('2026-41', '2026-10-05', '2026-10-11', [L('OpenAI', 'A'), L('OpenAI', 'B'), L('OpenAI', 'C'), L('OpenAI', 'D'), L('Google', 'G'), L('OpenAI', 'no', false)]),
    S('2026-40', '2026-09-28', '2026-10-04', [L('OpenAI', 'E'), L('OpenAI', 'F'), L('Other', 'X')]),
    S('2026-39', '2026-09-21', '2026-09-27', []),
  ];
  const m = mapaCalor(ss, empreses());
  assert.deepEqual(m.files.map((f) => f.name), ['OpenAI', 'Google']);
  const openai = m.files[0].caselles;
  assert.deepEqual(openai.map((c) => [c.n, c.nivell]), [[0, 0], [2, 2], [4, 3]]);
  assert.deepEqual(openai[2].titols, ['A', 'B', 'C', 'D']);
  assert.equal(openai[2].aria, 'OpenAI, semana 41: 4 lanzamientos');
  assert.equal(m.files[1].caselles[2].aria, 'Google, semana 41: 1 lanzamiento');
  assert.equal(openai[0].aria, 'OpenAI, semana 39: 0 lanzamientos');
  assert.equal(m.columnes[2].etiqueta, 'SEMANA 41 · 5 OCT–11 OCT 2026');
});

test('mapa: los meses de abajo agrupan las columnas por el mes del jueves', () => {
  const ss = [
    S('2026-41', '2026-10-05', '2026-10-11'), S('2026-40', '2026-09-28', '2026-10-04'),
    S('2026-39', '2026-09-21', '2026-09-27'), S('2026-36', '2026-08-31', '2026-09-06'), S('2026-35', '2026-08-24', '2026-08-30'),
  ].map((s) => ({ ...s, items: [L('OpenAI', 'x')] }));
  const m = mapaCalor(ss, empreses());
  assert.deepEqual(m.mesos.map((x) => [x.inici, x.span]), [[0, 1], [1, 2], [3, 2]]);
  assert.match(m.mesos[0].etiqueta, /^AG/);
  assert.match(m.mesos[2].etiqueta, /^OCT/);
});

test('mapa: sin semanas o sin lanzamientos no hay filas', () => {
  assert.deepEqual(mapaCalor([], empreses()).files, []);
  const sense = setmanes().map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, is_release: false })) }));
  assert.deepEqual(mapaCalor(sense, empreses()).files, []);
});

test('singular y plural en español', () => {
  assert.deepEqual([T.setmanes(1), T.setmanes(2)], ['1 semana', '2 semanas']);
});
