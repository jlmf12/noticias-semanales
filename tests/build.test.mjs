// tests/build.test.mjs — construye la web con datos de muestra y lee el HTML.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const arrel = path.resolve(import.meta.dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'noticias-semanales-build-'));

// En CI, ASTRO_BASE y ASTRO_SITE apuntan a GitHub Pages; en local, a la raíz.
const BASE = (process.env.ASTRO_BASE ?? '/').replace(/\/$/, '');
const SITE = (process.env.ASTRO_SITE ?? 'http://localhost:4321').replace(/\/$/, '');

function construeix(dades, nom) {
  const out = path.join(tmp, nom);
  const r = spawnSync(process.execPath, [path.join(arrel, 'node_modules/astro/astro.js'), 'build', '--outDir', out],
    { cwd: arrel, env: { ...process.env, NOTICIAS_DATA: dades }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return { llegeix: (rel) => fs.readFileSync(path.join(out, rel), 'utf8'), existeix: (rel) => fs.existsSync(path.join(out, rel)) };
}

const mostra = construeix(path.join(arrel, 'tests/fixtures/data'), 'mostra');
const hot = construeix(path.join(arrel, 'tests/fixtures/data-hot'), 'hot');
const llegeix = mostra.llegeix;
const compta = (html, re) => (html.match(re) ?? []).length;
const hi = (html, re) => assert.ok(re.test(html), `debería estar: ${re}`);
const no = (html, re) => assert.ok(!re.test(html), `no debería estar: ${re}`);

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('solo se generan rutas en español', () => {
  for (const dir of ['ca', 'es', 'en', 'setmana', 'week', 'como-se-hace']) assert.ok(!mostra.existeix(dir), dir);
  for (const rel of ['index.html', 'semana/2026-40/index.html', 'semana/2026-41/index.html',
    'privacidad/index.html', 'og/2026-41.png', 'og/default.png']) {
    assert.ok(mostra.existeix(rel), rel);
  }
  assert.ok(!mostra.existeix('confirmado/index.html'));
});

test('la permanente de una semana solo lleva el cuerpo de esa semana; el resto, resumido', () => {
  const html = llegeix('semana/2026-40/index.html');
  assert.equal(compta(html, /class="cos"/g), 1);
  for (const id of ['2026-40-01', '2026-40-02']) hi(html, new RegExp(`<li[^>]*id="${id}"`));
  for (const id of ['2026-41-01', '2026-41-02', '2026-41-03']) no(html, new RegExp(`id="${id}"`));
  const resum = html.match(/<a[^>]*class="setmana setmana-resum"[^>]*>/g) ?? [];
  assert.equal(resum.length, 1);
  assert.match(resum[0], /data-week="2026-41"/);
  assert.match(resum[0], new RegExp(`href="${BASE}/semana/2026-41/"`));
  assert.match(resum[0], /data-cos="Anthropic\|DeepSeek\|Other"/);
});

test('la permanente de una semana que no es la más nueva pide scroll; la más nueva no', () => {
  hi(llegeix('semana/2026-40/index.html'), /<div id="setmanes" data-obre="2026-40"/);
  hi(llegeix('semana/2026-41/index.html'), /<div id="setmanes">/);
});

test('las casillas del mapa de otra semana enlazan a su permanente; las de la propia, a la semana', () => {
  const html = llegeix('semana/2026-40/index.html');
  hi(html, new RegExp(`<a class="casella[^"]*" href="${BASE}/semana/2026-41/"[^>]*data-week="2026-41"`));
  hi(html, /<a class="casella[^"]*" href="#s-2026-40"[^>]*data-week="2026-40"/);
});

test('mapa de calor: una casilla por empresa × semana, con nivel y aria-label en español', () => {
  const html = llegeix('index.html');
  hi(html, /<section class="caixa mapa"/);
  const caselles = html.match(/<a class="casella[^>]*>/g) ?? [];
  assert.equal(caselles.length, 4);
  hi(html, /<a class="casella n1" href="#s-2026-40" aria-label="OpenAI, semana 40: 1 lanzamiento"/);
  hi(html, /<a class="casella n0" href="#s-2026-41" aria-label="OpenAI, semana 41: 0 lanzamientos"/);
  hi(html, /data-t="SEMANA 40 · 28 SEPT–4 OCT 2026" data-ts="\[&#34;OpenAI presenta Sora 3&#34;\]"/);
  hi(html, /<div class="llegenda"[^>]*>(?:(?!<\/div>)[\s\S])*>0<(?:(?!<\/div>)[\s\S])*>3\+</);
});

test('la portada lleva todas las semanas completas', () => {
  const html = llegeix('index.html');
  assert.equal(compta(html, /class="cos"/g), 2);
  no(html, /setmana-resum/);
});

test('el resumen de una semana solo muestra la semana y el titular principal, en español', () => {
  const html = llegeix('semana/2026-40/index.html');
  no(html, /top:/i);
  no(html, /novetat|stories/);
  hi(html, /<span class="tease">Anthropic lanza Claude Opus 5.5<\/span>/);
});

test('agrupación por mes: portada con el mes más nuevo abierto; permanente con el suyo', () => {
  const dades = path.join(tmp, 'dades-mesos');
  fs.cpSync(path.join(arrel, 'tests/fixtures/data'), dades, { recursive: true });
  const s40 = JSON.parse(fs.readFileSync(path.join(dades, 'weeks/2026-40.json'), 'utf8'));
  const s36 = { ...s40, week: '2026-36', from: '2026-08-31', to: '2026-09-06',
    items: s40.items.map((i) => ({ ...i, id: i.id.replace('2026-40', '2026-36') })) };
  fs.writeFileSync(path.join(dades, 'weeks/2026-36.json'), JSON.stringify(s36));
  const mesos = construeix(dades, 'mesos').llegeix;
  const mesosDe = (html) => (html.match(/<details class="mes"[^>]*>/g) ?? []);
  const portada = mesos('index.html');
  assert.deepEqual(mesosDe(portada).map((d) => [/data-mes="([^"]+)"/.exec(d)[1], / open/.test(d)]),
    [['2026-10', true], ['2026-09', false]]);
  hi(portada, /<span class="mes-nom">OCTUBRE 2026<\/span>/);
  hi(portada, /<span class="mes-nom">SEPTIEMBRE 2026<\/span>/);
  hi(portada, /class="mes-recompte">1 semana<\/span>/);
  assert.deepEqual((portada.match(/<details class="setmana"[^>]*>/g) ?? []).map((d) => / open/.test(d)), [true, false, false]);
  hi(portada, /<details class="mes" data-mes="2026-09"(?:(?!<details class="mes")[\s\S])*id="s-2026-36"/);
  const perm = mesos('semana/2026-36/index.html');
  assert.deepEqual(mesosDe(perm).map((d) => / open/.test(d)), [false, true]);
  assert.equal((portada.match(/<a class="casella/g) ?? []).length, 6);
  assert.equal((portada.match(/<span class="mes-mapa"/g) ?? []).length, 2);
});

test('metadatos: lang es, canonical, og:url, og:description y sin hreflang', () => {
  const html = llegeix('index.html');
  hi(html, /<html lang="es">/);
  hi(html, /<meta name="description" content="[^"]+"/);
  hi(html, /<meta property="og:description" content="[^"]+"/);
  hi(html, new RegExp(`<link rel="canonical" href="${SITE}${BASE}/"`));
  hi(html, new RegExp(`<meta property="og:url" content="${SITE}${BASE}/"`));
  hi(html, /<meta property="og:locale" content="es_ES"/);
  no(html, /hreflang|x-default|location\.replace/);
});

test('la portada sin semanas muestra el estado vacío y la OG por defecto', async () => {
  const { T } = await import('../src/lib/textos.js');
  const dades = path.join(tmp, 'dades-buides');
  fs.mkdirSync(path.join(dades, 'weeks'), { recursive: true });
  fs.copyFileSync(path.join(arrel, 'tests/fixtures/data/empresas.json'), path.join(dades, 'empresas.json'));
  const buida = construeix(dades, 'buida').llegeix;
  const html = buida('index.html');
  assert.ok(html.includes(`<p class="buit">${T.buit}</p>`));
  hi(html, /<meta property="og:image" content="https?:\/\/[^"]*\/og\/default\.png"/);
  no(llegeix('index.html'), /<p class="buit">/);
});

test('las portadas y la raíz llevan la OG de la última semana', () => {
  const html = llegeix('index.html');
  hi(html, /<meta property="og:image" content="https?:\/\/[^"]*\/og\/2026-41\.png"/);
  hi(html, /<meta name="twitter:image" content="https?:\/\/[^"]*\/og\/2026-41\.png"/);
  hi(html, /<meta property="og:title" content="Noticias Semanales · [^"]*41[^"]*"/);
  hi(html, /<meta property="og:image:width" content="1200"/);
  no(html, /og\/default\.png/);
});

test('accesibilidad: un solo h1, aria-pressed en los botones de empresa y emojis ocultos', () => {
  for (const rel of ['index.html', 'semana/2026-40/index.html', 'privacidad/index.html']) {
    assert.equal(compta(llegeix(rel), /<h1[\s>]/g), 1, rel);
  }
  const html = llegeix('index.html');
  hi(html, /<h1 class="logo">/);
  const botons = html.match(/<button class="empresa"[^>]*>/g) ?? [];
  assert.ok(botons.length > 0);
  for (const b of botons) assert.match(b, /aria-pressed="false"/);
  for (const e of ['🔥', '🚀']) {
    assert.ok(html.includes(`<span aria-hidden="true">${e}</span>`), `${e} oculto`);
  }
  const filtro = fs.readFileSync(path.join(arrel, 'public/filtro.js'), 'utf8');
  assert.match(filtro, /aria-pressed/);
});

test('no se muestra «×N»: solo el 🔥 con su texto accesible en español', () => {
  for (const pag of ['index.html', 'semana/2026-41/index.html']) no(llegeix(pag), /×\s*\d/);
  const html = llegeix('semana/2026-41/index.html');
  hi(html, /<div class="tx"><div class="titular"><span class="calent"><span aria-hidden="true">🔥<\/span><span class="sr-only">tema destacado<\/span><\/span> <a href="https:\/\/example.com\/opus"/);
  const files = html.match(/<li class="item"[\s\S]*?<\/li>/g) ?? [];
  assert.ok(files.length >= 3);
  for (const li of files) {
    if (/data-co="Other"/.test(li)) continue;
    assert.match(li, /<span class="co">[^<]+<\/span><\/li>$/, li);
  }
});

test('el título destaca IA y enlaza a la portada en todas las páginas', () => {
  for (const rel of ['index.html', 'semana/2026-40/index.html', 'privacidad/index.html']) {
    hi(llegeix(rel), new RegExp(`class="logo">\\s*<a href="${BASE}/" aria-label="Noticias Semanales, volver al inicio">NOTIC<span class="ia">IA<\\/span>S<br>SEMANALES<\\/a>`));
  }
});

test('marca y textos: Noticias Semanales, subtítulo nuevo y enlaces retirados', () => {
  const html = llegeix('index.html');
  hi(html, /class="logo">\s*<a[^>]*>NOTIC<span class="ia">IA<\/span>S<br>SEMANALES<\/a>/);
  hi(html, /Resumen semanal de novedades de Inteligencia Artificial\./);
  hi(html, /<span><span aria-hidden="true">🚀<\/span> Lanzamientos<\/span>/);
  for (const re of [/Cómo se hace/, /SUSCRÍBETE/, /Suscríbete/, /data-subscriu/, /#subscriu/,
    /GitHub/, /Sugerencias/, /Todas las semanas, en un solo lugar/,
    /NOTA DEL EDITOR/, /Esta semana todo el mundo ha sacado un modelo/]) no(html, re);
});

test('el pie solo conserva privacidad y el copyright exacto', () => {
  for (const rel of ['index.html', 'semana/2026-40/index.html', 'privacidad/index.html']) {
    const html = llegeix(rel);
    const peu = html.match(/<footer class="peu">[\s\S]*?<\/footer>/)[0];
    hi(peu, new RegExp(`<a href="${BASE}/privacidad/">Privacidad<\\/a>`));
    hi(peu, /<p class="copyright">©J&amp;J CODE STUDIO 2026<\/p>/);
    no(peu, /github|linkedin|sugerencias|suscríbete/i);
  }
});

test('🔥: manda el booleano hot; sin él, el umbral; un rumor nunca lo lleva', () => {
  const html = hot.llegeix('semana/2026-42/index.html');
  const li = (id) => html.match(new RegExp(`<li class="item"[^>]*id="${id}".*?</li>`, 's'))[0];
  hi(li('2026-42-01'), /class="calent"/);
  no(li('2026-42-02'), /class="calent"/);
  no(li('2026-42-03'), /class="calent"/);
  no(li('2026-42-04'), /class="calent"/);
  hi(llegeix('semana/2026-41/index.html'), /class="calent"/);
});

test('rumor: etiqueta discreta «no confirmado» junto al titular', () => {
  const html = hot.llegeix('semana/2026-42/index.html');
  assert.equal(compta(html, /class="rumor"/g), 2);
  hi(html, /<span class="rumor">no confirmado<\/span>/);
  const li = html.match(/<li class="item"[^>]*id="2026-42-03"[\s\S]*?<\/li>/)[0];
  hi(li, /<a [^>]*>Google prepara Gemini 4<\/a> <span class="rumor">no confirmado<\/span>/);
  no(llegeix('semana/2026-41/index.html'), /class="rumor"/);
});

test('filtro por categoría: cinco botones con aria-pressed y resúmenes con pares empresa-categoría', () => {
  const html = llegeix('index.html');
  const botons = html.match(/<button class="cat-btn"[^>]*>[^<]*<\/button>/g) ?? [];
  assert.equal(botons.length, 5);
  for (const b of botons) assert.match(b, /aria-pressed="false"/);
  assert.ok(botons[0].includes('data-cat="models"') && botons[0].includes('>MODELOS<'), botons[0]);
  const resum = llegeix('semana/2026-40/index.html').match(/<a[^>]*class="setmana setmana-resum"[^>]*>/)[0];
  assert.match(resum, /data-pars="[^"]*Anthropic~models/);
  const filtro = fs.readFileSync(path.join(arrel, 'public/filtro.js'), 'utf8');
  assert.match(filtro, /cat-btn/);
  assert.match(filtro, /estado\.cat|cat:/);
});

test('al pulsar una categoría la página baja a la primera tarjeta con resultados', () => {
  const filtro = fs.readFileSync(path.join(arrel, 'public/filtro.js'), 'utf8');
  assert.match(filtro, /cat-btn'\)\.forEach[\s\S]*?aplica\(\);[\s\S]*?baixaAlResultat\(\)/);
  assert.match(filtro, /primeraSetmanaVisible/);
  assert.match(filtro, /scrollIntoView/);
  const html = llegeix('index.html');
  hi(html, /<p class="buit sense-resultats" hidden>No hay noticias con ese filtro\./);
  const css = fs.readFileSync(path.join(arrel, 'src/styles/amable.css'), 'utf8');
  hi(css, /\.setmana \{[\s\S]*?scroll-margin-top: 16px/);
});

test('favicon: el robot SVG se sirve y se enlaza desde la raíz', () => {
  const svg = llegeix('favicon.svg');
  hi(svg, /<svg[^>]*width="64"[^>]*height="64"/);
  hi(svg, /fill="#0b1730"/);
  hi(svg, /<text[^>]*>🤖<\/text>/);
  const LINK = new RegExp(`<link rel="icon" type="image/svg\\+xml" href="${BASE}/favicon\\.svg"\\s*/?>`);
  for (const pag of ['index.html', 'semana/2026-40/index.html', 'privacidad/index.html']) hi(llegeix(pag), LINK);
});

test('marca: logo de J&J Code Studio centrado arriba y copyright al final de cada página', () => {
  for (const rel of ['index.html', 'semana/2026-40/index.html', 'privacidad/index.html']) {
    const html = llegeix(rel);
    hi(html, new RegExp(`<div class="marca-superior">\\s*<img src="${BASE}/jj-code-studio\\.png" alt="J&J Code Studio"`));
    hi(html, /<p class="copyright">©J&amp;J CODE STUDIO 2026<\/p>/);
  }
  assert.ok(fs.existsSync(path.join(arrel, 'public/jj-code-studio.png')));
});

test('la web ya no muestra ninguna pieza de suscripción', () => {
  for (const html of [llegeix('index.html'), hot.llegeix('index.html')]) {
    for (const re of [/data-subscriu/, /<dialog/, /suscripcion\.js/, /Turnstile/]) no(html, re);
  }
  assert.ok(!fs.existsSync(path.join(arrel, 'public/suscripcion.js')));
});

test('privacidad, en español y sin formularios', () => {
  const priv = llegeix('privacidad/index.html');
  hi(priv, /No hay formularios de registro ni de suscripción/);
  hi(priv, /No usa cookies/);
  no(priv, /@gmail\.com/);
});

test('la paleta usa azules oscuros degradados y destaca IA en el título', () => {
  const css = fs.readFileSync(path.join(arrel, 'src/styles/amable.css'), 'utf8');
  hi(css, /--fondo: #07101f/);
  hi(css, /--texto: #e9effb/);
  hi(css, /linear-gradient\(160deg, #07101f 0%, #0b1730 48%, #060f1d 100%\)/);
  hi(css, /\.logo \.ia \{[\s\S]*?linear-gradient\(120deg, #60a5fa 8%, #22d3ee 92%\)/);
});
