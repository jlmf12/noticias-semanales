// src/lib/textos.js — todos los textos visibles de la web, en español.

// En Astro sale de `base`; en Node (pruebas y scripts) usa ASTRO_BASE o la raíz.
const baseEntorno = import.meta.env?.BASE_URL ?? process.env.ASTRO_BASE ?? '/';
export const BASE = baseEntorno === '/' ? '' : baseEntorno.replace(/\/$/, '');
export const NOMBRE = 'Noticias Semanales';
export const COPYRIGHT = '©J&J CODE STUDIO 2026';

export const RUTAS = {
  inicio: '/',
  semana: 'semana',
  privacidad: 'privacidad',
};

export const T = {
  tagline: 'Resumen semanal de novedades de Inteligencia Artificial.',
  setmana: (n) => `SEMANA ${n}`,
  mesos: ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'],
  ariaCasella: (co, n, k) => `${co}, semana ${n}: ${k === 1 ? '1 lanzamiento' : `${k} lanzamientos`}`,
  tornar: '← Volver a las semanas',
  buit: 'Todavía no hay ninguna semana. Estamos leyendo las fuentes por ti.',
  cats: {
    models: 'MODELOS',
    products: 'PRODUCTOS',
    money: 'DINERO',
    research: 'INVESTIGACIÓN',
    society: 'SOCIEDAD Y REGULACIÓN',
  },
  quiHaTret: 'Lanzamientos',
  setmanes: (n) => (n === 1 ? '1 semana' : `${n} semanas`),
  fuentesN: (n) => `de ${n} fuentes`,
  calent: 'tema destacado',
  segells: ['CERO HYPE (MENTIRA)', 'HECHO CON DEMASIADO CAFÉ', 'LEÍDO POR TI', 'SIN CLICKBAIT (CASI)'],
  mes: (n, total) => `+${n} más · de ${total} fuentes`,
  rumor: 'no confirmado',
  categories: 'Categorías',
  privacitatTitol: 'Privacidad',
  privacitatText: [
    'Esta web es un resumen semanal de noticias de inteligencia artificial. No usa cookies, ni analítica, ni ningún tipo de seguimiento.',
    'No hay formularios de registro ni de suscripción: desde la web no se recogen datos personales.',
    'Los enlaces a las fuentes llevan a webs de terceros, que tienen sus propias políticas de privacidad.',
    'El contenido se publica con fines informativos. Los datos de las noticias se contrastan con las fuentes enlazadas.',
    'La web se sirve como sitio estático y no guarda información sobre las visitas.',
  ],
  mapaPista: 'Pulsa una empresa o una celda para filtrar las noticias. Usa las flechas para moverte por el mapa.',
  leyenda: 'Lanzamientos por semana',
  sinResultados: 'No hay noticias con ese filtro. Prueba con otra empresa o categoría.',
};

// A partir de cuántas fuentes una noticia lleva 🔥 (escala real: 1-4).
export const LLINDAR_CALENT = 3;

// 🔥: si el dato trae `hot` (booleano), manda; si no (datos antiguos), el umbral. Un rumor nunca lo lleva.
export const esCalent = (i) => i.rumor !== true && (typeof i.hot === 'boolean' ? i.hot : i.n >= LLINDAR_CALENT);

export const urlInici = () => `${BASE}${RUTAS.inicio}`;
export const urlSetmana = (week) => `${BASE}/${RUTAS.semana}/${week}/`;
export const urlPrivacitat = () => `${BASE}/${RUTAS.privacidad}/`;

export const numSetmana = (week) => String(parseInt(week.split('-')[1], 10));
// «OCTUBRE 2026» a partir de «2026-10».
export const nomMes = (mes) => `${T.mesos[parseInt(mes.slice(5), 10) - 1]} ${mes.slice(0, 4)}`;
export const segell = (week) => T.segells[parseInt(week.split('-')[1], 10) % T.segells.length];

export function dataCurta(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  const mes = new Intl.DateTimeFormat('es', { month: 'short', timeZone: 'UTC' })
    .format(d).replace(/\.$/, '').toUpperCase();
  return `${d.getUTCDate()} ${mes}`;
}

// «5 OCT–11 OCT 2026»; si la semana cruza el año, el año en ambos extremos.
export function rangSetmana(from, to) {
  const any = (iso) => iso.slice(0, 4);
  if (any(from) === any(to)) return `${dataCurta(from)}–${dataCurta(to)} ${any(to)}`;
  return `${dataCurta(from)} ${any(from)}–${dataCurta(to)} ${any(to)}`;
}
