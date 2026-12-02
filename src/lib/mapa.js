// src/lib/mapa.js — mapa de calor de actividad: empresa × semana (puro).
import { T, numSetmana, rangSetmana, dataCurta } from './textos.js';
import { mesDeSetmana } from './dades.js';

export function mapaCalor(setmanes, empreses) {
  const asc = [...setmanes].sort((a, b) => a.week.localeCompare(b.week));
  const columnes = asc.map((s, idx) => ({
    week: s.week, idx, etiqueta: `${T.setmana(numSetmana(s.week))} · ${rangSetmana(s.from, s.to)}`,
  }));
  const files = empreses.map((e) => ({
    name: e.name,
    caselles: asc.map((s, idx) => {
      const titols = s.items.filter((i) => i.is_release && i.company === e.name).map((i) => i.title.es);
      const n = titols.length;
      return { week: s.week, idx, n, nivell: Math.min(n, 3), titols, aria: T.ariaCasella(e.name, numSetmana(s.week), n) };
    }),
  })).filter((f) => f.caselles.some((c) => c.n > 0));
  // Etiquetas de abajo: una por mes (el del jueves), sobre las columnas que pertenecen.
  const mesos = [];
  asc.forEach((s, idx) => {
    const mes = mesDeSetmana(s);
    if (mesos.at(-1)?.mes === mes) mesos.at(-1).span += 1;
    else mesos.push({ mes, inici: idx, span: 1, etiqueta: dataCurta(`${mes}-15`).replace(/^\d+\s*/, '') });
  });
  return { columnes, files, mesos: mesos.map(({ mes, ...m }) => m) };
}
