// tests/og.test.mjs — imágenes OG, solo en español.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NOTICIAS_DATA = 'tests/fixtures/data';
const { fonts, encaixa, linies, glifsQueFalten, pngSetmana, pngDefecte, fontsSatori, AMPLE_TITOL, ALT_TITOL, ALT_FILA,
  AMPLE_PEU, textPeu, netejaPerFont, titolsOg } = await import('../src/lib/og-encaix.js')
  .then(async (m) => ({ ...m, ...(await import('../src/lib/og.js')) }));
const { setmanes } = await import('../src/lib/dades.js');
const { T } = await import('../src/lib/textos.js');

const F = fonts();
const midesPng = (png) => [png.readUInt32BE(16), png.readUInt32BE(20)];
const esPng = (png) => png.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

test('un titular corto cabe a 46 px en una línea', () => {
  const r = encaixa(F.text, 'Claude Opus 5.5 ya está aquí', { ample: AMPLE_TITOL, alt: ALT_TITOL });
  assert.equal(r.mida, 46); assert.equal(r.linies.length, 1); assert.equal(r.tallat, false);
});

test('un titular largo baja de tamaño y nunca pasa de dos líneas ni del ancho', () => {
  const llarg = 'La Agencia Española de Supervisión de la IA multa una empresa por primera vez en la historia';
  const r = encaixa(F.text, llarg, { ample: AMPLE_TITOL, alt: ALT_TITOL });
  assert.ok(r.linies.length <= 2);
  for (const l of r.linies) assert.ok(F.text.getAdvanceWidth(l, r.mida) <= AMPLE_TITOL);
});

test('un texto imposible se corta con «…»', () => {
  const r = encaixa(F.text, 'palabra '.repeat(60), { ample: AMPLE_TITOL, alt: ALT_TITOL });
  assert.equal(r.tallat, true); assert.equal(r.mida, 30); assert.ok(r.linies.at(-1).endsWith('…'));
  for (const l of r.linies) assert.ok(F.text.getAdvanceWidth(l, r.mida) <= AMPLE_TITOL);
});

test('una sola palabra más ancha que la caja se corta dentro del ancho', () => {
  const r = encaixa(F.text, 'Supercalifragilisticoespialidosamente'.repeat(3), { ample: AMPLE_TITOL, alt: ALT_TITOL });
  assert.equal(r.tallat, true);
  for (const l of r.linies) assert.ok(F.text.getAdvanceWidth(l, r.mida) <= AMPLE_TITOL);
});

test('linies parte por palabras y ninguna línea de más de una palabra pasa del ancho', () => {
  const l = linies(F.text, 'uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece', 40, 300);
  assert.ok(l.length > 1);
  for (const x of l) if (x.includes(' ')) assert.ok(F.text.getAdvanceWidth(x, 40) <= 300);
});

test('las dos líneas de 46 px caben en la fila', () => {
  assert.ok(2 * 46 * 1.05 <= ALT_TITOL);
  assert.ok(ALT_TITOL <= ALT_FILA - 2 * 6);
});

test('las fuentes de la OG tienen todos los caracteres (español)', () => {
  assert.deepEqual(glifsQueFalten(F.text, 'L·LÚGUBRE ÇÀÑ ¿¡ àèéíòóúïü l·l €$×'), []);
  assert.deepEqual(glifsQueFalten(F.display, 'NOTICIAS SEMANALES SEMANA AL DÍA 0123456789 ×ÇÀÉ'), []);
  for (const s of T.segells) assert.deepEqual(glifsQueFalten(F.display, s), [], s);
  assert.deepEqual(glifsQueFalten(F.mono, T.mes(28, 30)), []);
  assert.deepEqual(glifsQueFalten(F.display, 'Resumen semanal de novedades de Inteligencia Artificial.'), []);
});

test('glifsQueFalten detecta un carácter que la fuente no tiene', () => {
  assert.deepEqual(glifsQueFalten(F.text, 'hola 漢'), ['漢']);
});

test('el pie sin resta no dice «+0»: solo el número de fuentes', () => {
  assert.equal(textPeu(0, 30), 'de 30 fuentes');
  assert.equal(textPeu(5, 30), T.mes(5, 30));
});

test('el pie cabe: «+N más» (o solo el total) y el sello más largo no se solapan', () => {
  for (const peu of [textPeu(40, 31), textPeu(0, 31), textPeu(999, 999)]) {
    assert.deepEqual(glifsQueFalten(F.mono, peu), [], peu);
    for (const s of T.segells) {
      const mes = F.mono.getAdvanceWidth(peu, 22) + 24;
      const seg = F.display.getAdvanceWidth(s, 26) + 36 + 10;
      assert.ok(mes + seg + 40 <= AMPLE_PEU, `${peu} + ${s}`);
    }
  }
});

const fontAmb = (cars) => ({ charToGlyphIndex: (c) => (cars.includes(c) ? 1 : 0) });

test('netejaPerFont: sustituciones deterministas solo si falta el glifo', () => {
  const sense = fontAmb('abc <->\'".');
  assert.deepEqual(netejaPerFont(sense, '‘a’ “b” c → a ← b – c — a… b'),
    { text: '\'a\' "b" c -> a <- b - c - a... b', trets: [] });
  const amb = fontAmb('abc ‘’“”→–—…');
  assert.deepEqual(netejaPerFont(amb, '‘a’ “b” → – — …'), { text: '‘a’ “b” → – — …', trets: [] });
});

test('netejaPerFont: lo que no tiene glifo ni sustituto se quita, sin espacios dobles', () => {
  const r = netejaPerFont(F.text, 'Claude 🚀 llega 漢字 → ya');
  assert.equal(r.text, 'Claude llega -> ya');
  assert.deepEqual(r.trets, ['🚀', '漢', '字']);
  assert.deepEqual(glifsQueFalten(F.text, r.text), []);
  assert.deepEqual(netejaPerFont(F.text, 'L·LÚGUBRE ÇÀÑ ¿¡ €'), { text: 'L·LÚGUBRE ÇÀÑ ¿¡ €', trets: [] });
});

test('titolsOg: los títulos salen limpios y encajados', () => {
  const s = { week: '2026-41', fuentes: 30, items: [{ n: 3, og: { es: 'Nuevo modelo 🤖 → más rápido' } }] };
  const [t] = titolsOg(s);
  assert.deepEqual(t.linies, ['Nuevo modelo -> más rápido']);
  assert.deepEqual(t.trets, ['🤖']);
});

test('datos REALES: cada carácter quitado y cada título cortado de la OG se avisa', () => {
  const abans = process.env.NOTICIAS_DATA;
  delete process.env.NOTICIAS_DATA;
  try {
    for (const s of setmanes()) for (const t of titolsOg(s)) {
      for (const c of t.trets) console.warn(`AVISO: ${s.week} «${c}» (U+${c.codePointAt(0).toString(16).toUpperCase()}) quitado de la OG`);
      if (t.tallat) console.warn(`AVISO: ${s.week} «${t.linies.join(' ')}» se ha cortado en la OG: rehacer el título corto`);
      assert.deepEqual(glifsQueFalten(F.text, t.linies.join(' ')), [], s.week);
    }
  } finally {
    process.env.NOTICIAS_DATA = abans;
  }
});

test('la cabecera cabe: marca y etiqueta de semana', () => {
  const marca = F.display.getAdvanceWidth('NOTICIAS SEMANALES', 58) - 2 * 8;
  const wk = F.display.getAdvanceWidth(T.setmana(53), 27) + 40;
  assert.ok(marca + wk + 40 <= AMPLE_PEU);
});

test('todas las semanas: glifos y encaje de los títulos cortos', () => {
  for (const s of setmanes()) for (const it of s.items.filter((i) => i.og)) {
    assert.deepEqual(glifsQueFalten(F.text, it.og.es), [], s.week);
    const r = encaixa(F.text, it.og.es, { ample: AMPLE_TITOL, alt: ALT_TITOL });
    if (r.tallat) console.warn(`AVISO: ${s.week} «${it.og.es}» se ha cortado: rehacer el título corto`);
  }
});

test('fontsSatori da las tres familias', () => {
  assert.deepEqual(fontsSatori().map((f) => f.name), ['Archivo Black', 'Inter', 'JetBrains Mono']);
});

test('genera un PNG de 1200×630', async () => {
  const png = await pngSetmana(setmanes()[0]);
  assert.ok(esPng(png)); assert.deepEqual(midesPng(png), [1200, 630]);
});

test('una semana con un solo item con og también da un PNG de 1200×630', async () => {
  const s = setmanes()[0];
  const una = { ...s, items: [s.items[0], ...s.items.slice(1).map(({ og, ...r }) => r)] };
  const png = await pngSetmana(una); assert.ok(esPng(png)); assert.deepEqual(midesPng(png), [1200, 630]);
});

test('una semana sin ningún og cae al contenido por defecto', async () => {
  const s = setmanes()[0];
  const cap = { ...s, items: s.items.map(({ og, ...r }) => r) };
  const png = await pngSetmana(cap); assert.ok(esPng(png)); assert.deepEqual(midesPng(png), [1200, 630]);
});

test('la imagen por defecto es un PNG de 1200×630', async () => {
  const png = await pngDefecte();
  assert.ok(esPng(png)); assert.deepEqual(midesPng(png), [1200, 630]);
});

test('AMPLE_TITOL sale de la caja fija de la fila, y el titular más largo cabe línea a línea', () => {
  assert.equal(AMPLE_TITOL, 1048);
  for (const s of setmanes()) for (const t of titolsOg(s)) {
    for (const ln of t.linies) assert.ok(F.text.getAdvanceWidth(ln, t.mida) <= AMPLE_TITOL, s.week);
  }
});
