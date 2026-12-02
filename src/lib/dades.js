// src/lib/dades.js — leer y validar los datos (data/weeks/*.json).
// Los titulares están en español; la web no usa otros idiomas.
import fs from 'node:fs';
import path from 'node:path';

export const LANGS = ['es'];
export const CATEGORIES = ['models', 'products', 'money', 'research', 'society'];

export function arrelDades() {
  return path.resolve(process.cwd(), process.env.NOTICIAS_DATA ?? 'data');
}

export function setmanes() {
  const dir = path.join(arrelDades(), 'weeks');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => /^\d{4}-\d{2}\.json$/.test(f))
    .sort()
    .reverse()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
}

export function empreses() {
  return JSON.parse(fs.readFileSync(path.join(arrelDades(), 'empresas.json'), 'utf8'));
}

const textoOk = (o) => o && LANGS.every((l) => typeof o[l] === 'string');

export function errorsSetmana(s) {
  const e = [];
  if (!/^\d{4}-\d{2}$/.test(s.week ?? '')) e.push('week');
  if (s.note !== null && !textoOk(s.note)) e.push('note');
  for (const it of s.items ?? []) {
    if (!CATEGORIES.includes(it.category)) e.push(`${it.id}: category`);
    if (!textoOk(it.title)) e.push(`${it.id}: title`);
    if (!textoOk(it.line)) e.push(`${it.id}: line`);
    if (it.hot !== undefined && typeof it.hot !== 'boolean') e.push(`${it.id}: hot`);
    if (it.rumor !== undefined && typeof it.rumor !== 'boolean') e.push(`${it.id}: rumor`);
    if (it.og !== undefined && !textoOk(it.og)) e.push(`${it.id}: og`);
  }
  return e;
}

// El mes de una semana es el de su JUEVES (convenio ISO): así ninguna semana se parte entre dos meses.
export function mesDeSetmana(s) {
  const d = new Date(`${s.from}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 3);
  return d.toISOString().slice(0, 7);
}

// Las semanas (de la más nueva a la más vieja) agrupadas por mes, del más nuevo al más viejo.
export function agrupaPerMes(ss) {
  const mesos = [];
  for (const s of ss) {
    const mes = mesDeSetmana(s);
    if (mesos.at(-1)?.mes !== mes) mesos.push({ mes, setmanes: [] });
    mesos.at(-1).setmanes.push(s);
  }
  return mesos;
}
