// src/pages/og/[week].png.js — imagen OG de cada semana (solo en español).
import { setmanes } from '../../lib/dades.js';
import { pngSetmana } from '../../lib/og.js';

export function getStaticPaths() {
  return setmanes().map((s) => ({ params: { week: s.week }, props: { s } }));
}
export async function GET({ props }) {
  return new Response(await pngSetmana(props.s), { headers: { 'Content-Type': 'image/png' } });
}
