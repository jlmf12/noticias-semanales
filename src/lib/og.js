// src/lib/og.js — imagen OG de cada semana: cabecera, titulares al centro y pie.
import fs from 'node:fs';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { fonts, encaixa, netejaPerFont, FITXERS } from './og-encaix.js';
import { T, numSetmana, segell } from './textos.js';

export const AMPLE = 1200;
export const ALT = 630;
const PAD_V = 36;
const PAD_H = 44;
const ALT_CAP = 92;
const ALT_PEU = 54;
const SEPARACIO = 22;
export const AMPLE_PEU = AMPLE - 2 * PAD_H;
const ALT_MIG = ALT - 2 * PAD_V - ALT_CAP - ALT_PEU - 2 * SEPARACIO;
const FILES = 3;
const ENTRE_FILES = 16;
export const ALT_FILA = (ALT_MIG - (FILES - 1) * ENTRE_FILES) / FILES;
const VORA = 6;

export const AMPLE_TITOL = AMPLE_PEU - 12 - 2 * VORA - 40;
export const ALT_TITOL = 100;

const TEXT_DEFECTE = 'Resumen semanal de novedades de Inteligencia Artificial.';

export const textPeu = (resta, total) => (resta > 0 ? T.mes(resta, total) : T.fuentesN(total));

const net = (font, text) => netejaPerFont(font, text).text;

const h = (type, style, ...children) => ({ type, props: { style, children: children.length === 1 ? children[0] : children } });

let cauSatori;
export const fontsSatori = () => {
  if (!cauSatori) {
    cauSatori = [
      { name: 'Archivo Black', data: fs.readFileSync(FITXERS.display), weight: 400, style: 'normal' },
      { name: 'Inter', data: fs.readFileSync(FITXERS.text), weight: 800, style: 'normal' },
      { name: 'JetBrains Mono', data: fs.readFileSync(FITXERS.mono), weight: 700, style: 'normal' },
    ];
  }
  return cauSatori;
};

async function png(arbre) {
  const svg = await satori(arbre, { width: AMPLE, height: ALT, fonts: fontsSatori() });
  return Buffer.from(new Resvg(svg, { fitTo: { mode: 'width', value: AMPLE } }).render().asPng());
}

const capcalera = (dreta) => h('div', { display: 'flex', height: ALT_CAP, flexShrink: 0, justifyContent: 'space-between', alignItems: 'center' },
  h('div', { display: 'flex', fontFamily: 'Archivo Black', fontSize: 58, letterSpacing: -1.6, lineHeight: 1, color: '#f4f8ff' },
    'NOTIC', h('span', { color: '#38bdf8' }, 'IA'), 'S SEMANALES'),
  h('div', { fontFamily: 'Archivo Black', fontSize: 27, background: 'linear-gradient(135deg, #2563eb 0%, #0891b2 100%)', color: '#ffffff', padding: '11px 20px', borderRadius: 999, whiteSpace: 'nowrap' }, net(fonts().display, dreta)));

const segellDiv = (text) => h('div', { fontFamily: 'Archivo Black', fontSize: 26, background: 'linear-gradient(135deg, #0e7490 0%, #2563eb 100%)', color: '#ffffff',
  padding: '7px 18px', borderRadius: 999, whiteSpace: 'nowrap' }, net(fonts().display, text));

const peu = (esquerra, dreta) => h('div', { display: 'flex', height: ALT_PEU, flexShrink: 0, marginTop: SEPARACIO,
  justifyContent: esquerra ? 'space-between' : 'flex-end', alignItems: 'center' },
  ...(esquerra ? [h('div', { fontFamily: 'JetBrains Mono', fontSize: 22, color: '#9fb3d4', whiteSpace: 'nowrap' }, net(fonts().mono, esquerra))] : []),
  segellDiv(dreta));

const marc = (...fills) => h('div', { width: AMPLE, height: ALT, display: 'flex', flexDirection: 'column',
  background: 'linear-gradient(135deg, #08111f 0%, #122a4f 55%, #091528 100%)', color: '#e9effb', padding: `${PAD_V}px ${PAD_H}px`, fontFamily: 'Inter' }, ...fills);

function migDefecte() {
  const e = encaixa(fonts().display, net(fonts().display, TEXT_DEFECTE), { ample: AMPLE_PEU, alt: ALT_MIG, max: 64, min: 40, maxLinies: 4 });
  return h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'center', height: ALT_MIG, flexShrink: 0, marginTop: SEPARACIO,
    fontFamily: 'Archivo Black', fontSize: e.mida, lineHeight: 1.05, color: '#f4f8ff' },
    ...e.linies.map((l) => h('div', { whiteSpace: 'nowrap' }, l)));
}

export function titolsOg(s) {
  const F = fonts();
  return s.items.filter((i) => i.og).slice(0, FILES).map((i) => {
    const { text, trets } = netejaPerFont(F.text, i.og.es);
    return { n: i.n, trets, ...encaixa(F.text, text, { ample: AMPLE_TITOL, alt: ALT_TITOL }) };
  });
}

export async function pngSetmana(s) {
  const top = titolsOg(s);
  const resta = Math.max(0, s.items.length - top.length);
  const wk = T.setmana(numSetmana(s.week));
  const peuSetmana = peu(textPeu(resta, s.fuentes), segell(s.week));
  if (!top.length) return png(marc(capcalera(wk), migDefecte(), peuSetmana));

  const files = top.map((e, k) => h('div', { display: 'flex', height: ALT_FILA, flexShrink: 0, marginTop: k ? ENTRE_FILES : 0, alignItems: 'center',
    background: '#10233f', border: `2px solid #284a78`, borderRadius: 18, padding: '0 22px 0 18px', overflow: 'hidden' },
    h('div', { display: 'flex', flexDirection: 'column', fontSize: e.mida, fontWeight: 800, lineHeight: 1.05, width: AMPLE_TITOL, flexShrink: 0, color: '#e9effb' },
      ...e.linies.map((l) => h('div', { whiteSpace: 'nowrap' }, l)))));

  return png(marc(
    capcalera(wk),
    h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'center', height: ALT_MIG, flexShrink: 0,
      marginTop: SEPARACIO, paddingRight: 12 }, ...files),
    peuSetmana,
  ));
}

export async function pngDefecte() {
  return png(marc(capcalera('AL DÍA'), migDefecte(), peu(null, 'SIN CLICKBAIT (CASI)')));
}
