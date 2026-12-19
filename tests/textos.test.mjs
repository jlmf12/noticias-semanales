// tests/textos.test.mjs — textos y rutas, solo en español.
import test from 'node:test';
import assert from 'node:assert/strict';
import { T, NOMBRE, COPYRIGHT, urlSetmana, urlInici, dataCurta, rangSetmana, nomMes, segell } from '../src/lib/textos.js';

test('todos los textos visibles están en español', () => {
  assert.equal(NOMBRE, 'Noticias Semanales');
  assert.equal(COPYRIGHT, '©J&J CODE STUDIO 2026');
  assert.equal(T.tagline, 'Resumen semanal de novedades de Inteligencia Artificial.');
  assert.equal(T.setmana(41), 'SEMANA 41');
  assert.equal(T.cats.models, 'MODELOS');
  assert.equal(T.cats.society, 'SOCIEDAD Y REGULACIÓN');
  assert.equal(T.privacitatTitol, 'Privacidad');
  assert.equal(T.rumor, 'no confirmado');
  assert.equal(T.mesos[0], 'ENERO');
  assert.equal(T.mesos[11], 'DICIEMBRE');
});

test('rutas en español, sin segmento de idioma', () => {
  const base = (process.env.ASTRO_BASE ?? '/').replace(/\/$/, '');
  assert.equal(urlInici(), `${base}/`);
  assert.equal(urlSetmana('2026-41'), `${base}/semana/2026-41/`);
  assert.ok(!urlSetmana('2026-41').includes('/es/'));
});

test('fechas en español', () => {
  assert.match(dataCurta('2026-10-06'), /^6 OCT/);
  assert.equal(rangSetmana('2026-10-05', '2026-10-11'), '5 OCT–11 OCT 2026');
  assert.equal(rangSetmana('2026-12-28', '2027-01-03'), '28 DIC 2026–3 ENE 2027');
  assert.equal(nomMes('2026-10'), 'OCTUBRE 2026');
});

test('el marcador 🔥 aparece a partir de 3 fuentes', async () => {
  const { LLINDAR_CALENT } = await import('../src/lib/textos.js');
  assert.equal(LLINDAR_CALENT, 3);
  assert.equal(segell('2026-41'), T.segells[41 % T.segells.length]);
});

test('la suscripción ya no tiene textos ni claves visibles', () => {
  for (const k of ['subsCap', 'subsSetmana', 'subsPeu', 'subsTitol', 'subsBoto', 'subsCamp', 'subsPlaceholder',
    'subsOk', 'subsError', 'subsFalta', 'subsEspera', 'subsEnviant', 'tanca', 'aboutTitol', 'aboutText']) {
    assert.equal(T[k], undefined, k);
  }
  assert.ok(T.privacitatText.length > 0);
  assert.ok(T.privacitatTitol);
});
