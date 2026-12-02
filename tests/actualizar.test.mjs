// tests/actualizar.test.mjs — generador semanal, fuentes y automatización.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  semanaISO,
  semanaAnterior,
  intervaloSemana,
  normalizar,
  limpiarTexto,
  recortar,
  analizarFeed,
  tieneInteresIA,
  detectarEmpresa,
  clasificarCategoria,
  esLanzamiento,
  agruparNoticias,
  crearSemana,
} from '../scripts/actualizar-noticias.mjs';

const raiz = path.resolve(import.meta.dirname, '..');

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>Fuente de prueba</title>
    <item>
      <title>OpenAI lanza GPT-9 - Fuente de prueba</title>
      <link>https://ejemplo.es/gpt-9?utm=1</link>
      <pubDate>Mon, 23 Nov 2026 10:00:00 GMT</pubDate>
      <description><![CDATA[<p>La <strong>inteligencia artificial</strong> avanza.</p>]]></description>
      <content:encoded><![CDATA[<p>OpenAI anuncia un modelo con mil millones de parámetros.</p>]]></content:encoded>
      <category>Inteligencia artificial</category>
    </item>
  </channel>
</rss>`;

test('la semana ISO se calcula en UTC y la publicación usa la última completa', () => {
  assert.deepEqual(intervaloSemana('2026-48'), {
    week: '2026-48',
    from: '2026-11-23',
    to: '2026-11-29',
  });
  assert.equal(semanaISO(new Date('2026-12-01T12:00:00Z')).week, '2026-49');
  assert.equal(semanaAnterior(new Date('2026-12-01T12:00:00Z')).week, '2026-48');
  assert.throws(() => intervaloSemana('2026-54'), /Semana no válida/);
  assert.throws(() => intervaloSemana('semana'), /Semana no válida/);
});

test('los textos de los feeds se limpian y se recortan sin romper palabras', () => {
  assert.equal(limpiarTexto('<p>IA&nbsp; &amp; <b>OpenAI</b></p>'), 'IA & OpenAI');
  assert.equal(recortar('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 10), 'ABCDEFGHI…');
  assert.equal(recortar('Texto corto', 50), 'Texto corto');
  assert.equal(normalizar('  Inteligencia   ARTIFICIAL  '), 'inteligencia artificial');
});

test('el lector de RSS entiende RSS, CDATA, categorías y fechas', () => {
  const noticias = analizarFeed(XML, { nombre: 'Fuente de prueba' });
  assert.equal(noticias.length, 1);
  assert.equal(noticias[0].titulo, 'OpenAI lanza GPT-9');
  assert.equal(noticias[0].linea, 'OpenAI anuncia un modelo con mil millones de parámetros.');
  assert.equal(noticias[0].url, 'https://ejemplo.es/gpt-9?utm=1');
  assert.equal(noticias[0].fecha, '2026-11-23');
  assert.equal(noticias[0].fuente, 'Fuente de prueba');
  assert.deepEqual(noticias[0].categorias, ['Inteligencia artificial']);
});

test('solo se quedan las noticias relacionadas con inteligencia artificial', () => {
  assert.equal(tieneInteresIA('OpenAI lanza GPT-9', 'Un modelo nuevo'), true);
  assert.equal(tieneInteresIA('La IA cambia la forma de trabajar', ''), true);
  assert.equal(tieneInteresIA('El Real Madrid gana la liga', 'Crónica del partido'), false);
});

test('se detectan empresas y se clasifican las noticias por tema', () => {
  const empresas = [{ name: 'OpenAI', aliases: ['openai', 'chatgpt'] }];
  assert.equal(detectarEmpresa('OpenAI lanza GPT-9', '', empresas), 'OpenAI');
  assert.equal(detectarEmpresa('Una receta de croquetas', '', empresas), 'Other');
  assert.equal(clasificarCategoria('Anthropic recauda 300 millones de dólares', ''), 'money');
  assert.equal(clasificarCategoria('Google presenta Gemini 3 con nuevos parámetros', ''), 'models');
  assert.equal(clasificarCategoria('Meta lanza unas gafas de IA', ''), 'products');
  assert.equal(esLanzamiento('Meta lanza unas gafas de IA'), true);
  assert.equal(esLanzamiento('El mercado sigue creciendo'), false);
});

test('las noticias repetidas se agrupan y se marcan como destacadas', () => {
  const noticias = [
    { titulo: 'OpenAI lanza GPT-9', linea: 'Noticia A', url: 'https://a.es/1', fecha: '2026-11-23', fuente: 'A', empresa: 'OpenAI' },
    { titulo: 'OpenAI lanza GPT-9', linea: 'Noticia B más completa', url: 'https://b.es/1?utm=1', fecha: '2026-11-24', fuente: 'B', empresa: 'OpenAI' },
    { titulo: 'OpenAI lanza GPT-9', linea: 'Noticia C', url: 'https://c.es/1', fecha: '2026-11-25', fuente: 'C', empresa: 'OpenAI' },
    { titulo: 'Anthropic recauda 300 millones de dólares', linea: 'Ronda de inversión', url: 'https://d.es/2', fecha: '2026-11-26', fuente: 'D', empresa: 'Anthropic' },
  ];
  const grupos = agruparNoticias(noticias);
  assert.equal(grupos.length, 2);
  assert.equal(grupos[0].n, 3);
  assert.equal(grupos[0].linea, 'Noticia B más completa');
});

test('crearSemana genera un JSON válido, con ids, fuentes y destacados', () => {
  const semana = intervaloSemana('2026-48');
  const noticias = [
    { titulo: 'OpenAI lanza GPT-9', linea: 'Noticia A', url: 'https://a.es/1', fecha: '2026-11-23', fuente: 'A', empresa: 'OpenAI' },
    { titulo: 'OpenAI lanza GPT-9', linea: 'Noticia B', url: 'https://b.es/1', fecha: '2026-11-24', fuente: 'B', empresa: 'OpenAI' },
    { titulo: 'OpenAI lanza GPT-9', linea: 'Noticia C', url: 'https://c.es/1', fecha: '2026-11-25', fuente: 'C', empresa: 'OpenAI' },
    { titulo: 'Anthropic recauda 300 millones de dólares', linea: 'Ronda de inversión', url: 'https://d.es/2', fecha: '2026-11-26', fuente: 'D', empresa: 'Anthropic' },
  ];
  const objeto = crearSemana({ semana, noticias, fuentes: 4, candidatas: 12 });
  assert.equal(objeto.week, '2026-48');
  assert.equal(objeto.from, '2026-11-23');
  assert.equal(objeto.to, '2026-11-29');
  assert.equal(objeto.fuentes, 4);
  assert.equal(objeto.candidatas, 12);
  assert.equal(objeto.items.length, 2);
  assert.equal(objeto.items[0].id, '2026-48-01');
  assert.equal(objeto.items[0].n, 3);
  assert.equal(objeto.items[0].hot, true);
  assert.equal(objeto.items[0].is_release, true);
  assert.equal(objeto.items[1].category, 'money');
  assert.equal(objeto.items[1].is_release, false);
  assert.equal(objeto.items[0].title.es, 'OpenAI lanza GPT-9');
});

test('las fuentes y la automatización están preparadas', () => {
  const fuentes = JSON.parse(fs.readFileSync(path.join(raiz, 'data', 'fuentes.json'), 'utf8'));
  assert.ok(Array.isArray(fuentes));
  assert.ok(fuentes.length >= 5);
  for (const fuente of fuentes) {
    assert.ok(fuente.nombre, 'nombre');
    assert.match(fuente.url, /^https:\/\//);
    assert.equal(fuente.idioma, 'es');
  }

  const flujo = fs.readFileSync(path.join(raiz, '.github', 'workflows', 'actualizar.yml'), 'utf8');
  assert.match(flujo, /cron: '15 6 \* \* \*'/);
  assert.match(flujo, /cron: '45 7 \* \* 1'/);
  assert.match(flujo, /npm run recoger/);
  assert.match(flujo, /npm run publicar/);
  assert.match(flujo, /ASTRO_BASE/);
  assert.doesNotMatch(flujo, /jrbayguade|ai-weekly|AI_WEEKLY/);

  const despliegue = fs.readFileSync(path.join(raiz, '.github', 'workflows', 'deploy.yml'), 'utf8');
  assert.match(despliegue, /ASTRO_BASE/);
  assert.match(despliegue, /ASTRO_SITE/);
  assert.doesNotMatch(despliegue, /jrbayguade|ai-weekly|AI_WEEKLY/);

  const paquete = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8'));
  assert.equal(paquete.scripts.recoger, 'node scripts/actualizar-noticias.mjs --recoger');
  assert.equal(paquete.scripts.publicar, 'node scripts/actualizar-noticias.mjs --publicar');
  assert.equal(paquete.scripts.paquete, 'node scripts/empaquetar.mjs');
  assert.ok(fs.existsSync(path.join(raiz, 'scripts', 'empaquetar.mjs')));
});
