#!/usr/bin/env node
// scripts/actualizar-noticias.mjs — recoge noticias en español y prepara la
// semana. La recogida diaria alimenta una caché; los lunes se publica la última
// semana completa. También se puede ejecutar a mano.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser } from 'fast-xml-parser';
import { errorsSetmana as erroresSemana } from '../src/lib/dades.js';

const DIA = 86400000;
const RAIZ = process.cwd();
const CACHE = path.join(RAIZ, 'data', 'candidatas');
const SEMANAS = path.join(RAIZ, 'data', 'weeks');
const FUENTES = path.join(RAIZ, 'data', 'fuentes.json');
const EMPRESAS = path.join(RAIZ, 'data', 'empresas.json');
const MAX_NOTICIAS = 40;
const MIN_NOTICIAS = 5;

const PARSER = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  cdataPropName: '#cdata',
  trimValues: true,
  parseTagValue: false,
  parseAttributeValue: false,
});

export function iso(fecha) {
  return fecha.toISOString().slice(0, 10);
}

// Semana ISO (lunes-domingo) de una fecha.
export function semanaISO(fecha = new Date()) {
  const d = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()));
  const dia = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dia);
  const anyo = d.getUTCFullYear();
  const inicio = Date.UTC(anyo, 0, 1);
  const numero = Math.ceil((((d.getTime() - inicio) / DIA) + 1) / 7);
  const lunes = new Date(Date.UTC(anyo, 0, 4));
  const desfase = (lunes.getUTCDay() || 7) - 1;
  lunes.setUTCDate(lunes.getUTCDate() - desfase + (numero - 1) * 7);
  return {
    week: `${anyo}-${String(numero).padStart(2, '0')}`,
    from: iso(lunes),
    to: iso(new Date(lunes.getTime() + 6 * DIA)),
  };
}

export function intervaloSemana(semana) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(semana));
  if (!m) throw new Error(`Semana no válida: ${semana}`);
  const anyo = Number(m[1]);
  const numero = Number(m[2]);
  if (numero < 1 || numero > 53) throw new Error(`Semana no válida: ${semana}`);
  const lunes = new Date(Date.UTC(anyo, 0, 4));
  const desfase = (lunes.getUTCDay() || 7) - 1;
  lunes.setUTCDate(lunes.getUTCDate() - desfase + (numero - 1) * 7);
  const resultado = {
    week: semana,
    from: iso(lunes),
    to: iso(new Date(lunes.getTime() + 6 * DIA)),
  };
  const comprobacion = semanaISO(new Date(lunes.getTime() + 3 * DIA));
  if (comprobacion.week !== semana) throw new Error(`Semana no válida: ${semana}`);
  return resultado;
}

// La última semana completa: la anterior a la semana en curso.
export function semanaAnterior(fecha = new Date()) {
  return semanaISO(new Date(fecha.getTime() - 7 * DIA));
}

export function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function comoArray(valor) {
  if (valor === undefined || valor === null) return [];
  return Array.isArray(valor) ? valor : [valor];
}

function textoDe(valor) {
  if (valor === undefined || valor === null) return '';
  if (typeof valor === 'string' || typeof valor === 'number') return String(valor);
  if (Array.isArray(valor)) return valor.map(textoDe).join(' ');
  if (typeof valor === 'object') {
    if (valor['#cdata'] !== undefined) return textoDe(valor['#cdata']);
    if (valor['#text'] !== undefined) return textoDe(valor['#text']);
    if (valor['@_term'] !== undefined) return textoDe(valor['@_term']);
  }
  return '';
}

export function limpiarTexto(html) {
  let texto = String(html ?? '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  texto = texto
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s*(Leer más|Read more|The post .* appeared first on .*)\s*$/i, '');
  return texto.replace(/\s+/g, ' ').trim();
}

export function recortar(texto, max) {
  const limpio = String(texto ?? '').trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  const espacio = corte.lastIndexOf(' ');
  return `${(espacio > max * 0.55 ? corte.slice(0, espacio) : corte).replace(/[,;:.\s]+$/, '')}…`;
}

function enlaceDe(nodo) {
  for (const enlace of comoArray(nodo.link)) {
    if (typeof enlace === 'string' && enlace.trim()) return enlace.trim();
    if (enlace && typeof enlace === 'object') {
      const rel = enlace['@_rel'];
      if (!rel || rel === 'alternate') {
        if (enlace['@_href']) return String(enlace['@_href']);
        const texto = textoDe(enlace);
        if (texto) return texto;
      }
    }
  }
  return textoDe(nodo.guid) || textoDe(nodo.id);
}

function fechaDe(nodo) {
  const bruto = [nodo.pubDate, nodo.published, nodo.updated, nodo['dc:date']]
    .map(textoDe)
    .find(Boolean);
  if (!bruto) return null;
  const fecha = new Date(bruto);
  return Number.isNaN(fecha.getTime()) ? null : iso(fecha);
}

function categoriasDe(nodo) {
  return comoArray(nodo.category).map(textoDe).filter(Boolean);
}

function escaparRegex(texto) {
  return String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function analizarFeed(xml, fuente) {
  const doc = PARSER.parse(xml);
  const nodos = comoArray(doc?.rss?.channel?.item ?? doc?.feed?.entry ?? doc?.['rdf:RDF']?.item);
  return nodos.map((nodo) => {
    const titulo = limpiarTexto(textoDe(nodo.title))
      .replace(new RegExp(`\\s*[-–|]\\s*${escaparRegex(fuente.nombre)}\\s*$`, 'i'), '')
      .trim();
    const descripcion = limpiarTexto(textoDe(nodo['content:encoded'] ?? nodo.description ?? nodo.summary ?? nodo.content));
    return {
      titulo,
      linea: recortar(descripcion, 220),
      url: enlaceDe(nodo),
      fecha: fechaDe(nodo),
      fuente: fuente.nombre,
      categorias: categoriasDe(nodo),
    };
  }).filter((noticia) => noticia.titulo && noticia.url && noticia.fecha);
}

const TERMINOS_IA = [
  /\binteligencia artificial\b/, /\binteligencia generativa\b/, /\bgenerative ai\b/,
  /\b(?:ia|ai)\b/, /\bchatgpt\b/, /\bopenai\b/, /\banthropic\b/, /\bclaude\b/,
  /\bgemini\b/, /\bdeepmind\b/, /\bllama\b/, /\bdeepseek\b/, /\bmistral\b/,
  /\bgrok\b/, /\bcopilot\b/, /\bmidjourney\b/, /\bsora\b/, /\bqwen\b/,
  /\bhugging face\b/, /\bnvidia\b/, /\bmodelos? de lenguaje\b/,
  /\bmodelos? fundacional(?:es)?\b/, /\baprendizaje automatico\b/,
  /\bmachine learning\b/, /\bdeep learning\b/, /\bagentes? (?:de )?(?:ia|inteligencia artificial)\b/,
  /\brobotica\b/, /\brobots? humanoides?\b/, /\bimagenes? generad(?:a|as|o|os)\b/,
];

export function tieneInteresIA(titulo, linea = '') {
  const texto = normalizar(`${titulo} ${linea}`);
  return TERMINOS_IA.some((re) => re.test(texto));
}

function contienePalabra(texto, palabra) {
  let desde = 0;
  while (true) {
    const i = texto.indexOf(palabra, desde);
    if (i < 0) return -1;
    const antes = texto[i - 1] ?? ' ';
    const despues = texto[i + palabra.length] ?? ' ';
    if (!/[a-z0-9]/.test(antes) && !/[a-z0-9]/.test(despues)) return i;
    desde = i + 1;
  }
}

export function detectarEmpresa(titulo, linea, empresas) {
  const texto = normalizar(`${titulo} ${linea}`);
  let mejor = { nombre: 'Other', posicion: Number.POSITIVE_INFINITY, longitud: 0 };
  for (const empresa of empresas) {
    for (const alias of empresa.aliases ?? []) {
      const limpio = normalizar(alias);
      if (!limpio) continue;
      const posicion = contienePalabra(texto, limpio);
      if (posicion < 0) continue;
      if (posicion < mejor.posicion || (posicion === mejor.posicion && limpio.length > mejor.longitud)) {
        mejor = { nombre: empresa.name, posicion, longitud: limpio.length };
      }
    }
  }
  return mejor.nombre;
}

const REGLAS_CATEGORIA = {
  models: ['modelo', 'modelos', 'gpt', 'claude', 'gemini', 'llama', 'deepseek', 'mistral', 'grok',
    'qwen', 'pesos abiertos', 'codigo abierto', 'parametros', 'entrenamiento', 'benchmark'],
  money: ['millones', 'dolares', 'euros', 'ronda', 'valoracion', 'ingresos', 'beneficio', 'compra',
    'adquiere', 'adquisicion', 'inversion', 'financia', 'precio', 'suscripcion', 'ipo', 'facturacion',
    'contrato', 'acciones', 'mercado'],
  research: ['estudio', 'investigacion', 'paper', 'cientifico', 'cientificos', 'hallazgo', 'universidad',
    'laboratorio', 'demuestra', 'descubren', 'avance', 'prueba', 'evaluacion'],
  society: ['regulacion', 'legislacion', 'ley', 'gobierno', 'demanda', 'tribunal', 'privacidad',
    'derechos', 'parlamento', 'europa', 'comision europea', 'prohibicion', 'sancion', 'politica',
    'congreso', 'senado', 'seguridad nacional'],
  products: ['aplicacion', 'app', 'herramienta', 'funcion', 'asistente', 'chatbot', 'integracion',
    'dispositivo', 'gafas', 'movil', 'actualizacion', 'disponible', 'servicio', 'usuario', 'usuarios',
    'robot', 'robots', 'humanoide', 'humanoides'],
};

const ORDEN_CATEGORIAS = ['models', 'money', 'research', 'society', 'products'];

export function clasificarCategoria(titulo, linea = '') {
  const t = normalizar(titulo);
  const todo = `${t} ${normalizar(linea)}`;
  let mejor = { categoria: 'products', puntos: -1 };
  for (const categoria of ORDEN_CATEGORIAS) {
    let puntos = 0;
    for (const termino of REGLAS_CATEGORIA[categoria]) {
      if (contienePalabra(t, termino) >= 0) puntos += 3;
      else if (contienePalabra(todo, termino) >= 0) puntos += 1;
    }
    if (puntos > mejor.puntos) mejor = { categoria, puntos };
  }
  return mejor.categoria;
}

const TERMINOS_LANZAMIENTO = ['lanza', 'lanzan', 'presenta', 'presentan', 'estrena', 'publica',
  'anuncian', 'anuncia', 'disponible', 'introduce', 'revela', 'despliega', 'llega'];

export function esLanzamiento(titulo) {
  const t = normalizar(titulo);
  return TERMINOS_LANZAMIENTO.some((termino) => contienePalabra(t, termino) >= 0);
}

const VACIAS = new Set(['para', 'con', 'los', 'las', 'una', 'unos', 'unas', 'del', 'que', 'por',
  'como', 'mas', 'sobre', 'tras', 'este', 'esta', 'estos', 'estas', 'entre', 'desde', 'hasta',
  'sus', 'sin', 'son', 'han', 'hay', 'the', 'and', 'for', 'with', 'from', 'segun']);

function tokensTitulo(titulo) {
  return new Set(normalizar(titulo)
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((palabra) => palabra.length > 3 && !VACIAS.has(palabra)));
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let comunes = 0;
  for (const x of a) if (b.has(x)) comunes += 1;
  return comunes / (a.size + b.size - comunes);
}

function claveUrl(url) {
  return String(url ?? '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
}

export function agruparNoticias(noticias) {
  const grupos = [];
  for (const noticia of noticias) {
    const tokens = tokensTitulo(noticia.titulo);
    const url = claveUrl(noticia.url);
    const encontrado = grupos.find((grupo) => {
      if (url && grupo.url === url) return true;
      return grupo.empresa === noticia.empresa && jaccard(tokens, grupo.tokens) >= 0.62;
    });
    if (encontrado) {
      encontrado.fuentes.add(noticia.fuente);
      encontrado.n = encontrado.fuentes.size;
      if ((noticia.linea ?? '').length > (encontrado.linea ?? '').length) encontrado.linea = noticia.linea;
      continue;
    }
    grupos.push({ ...noticia, url, n: 1, fuentes: new Set([noticia.fuente]), tokens });
  }
  return grupos;
}

export function crearSemana({ semana, noticias, fuentes = 0, candidatas = noticias.length, maxNoticias = MAX_NOTICIAS }) {
  const agrupadas = agruparNoticias(noticias).sort((a, b) =>
    b.n - a.n || b.fecha.localeCompare(a.fecha) || a.titulo.localeCompare(b.titulo, 'es'));
  const seleccionadas = agrupadas.slice(0, maxNoticias);
  const objeto = {
    week: semana.week,
    from: semana.from,
    to: semana.to,
    fuentes,
    candidatas,
    note: null,
    items: seleccionadas.map((noticia, indice) => {
      const titulo = recortar(noticia.titulo, 180);
      const linea = recortar(noticia.linea || `Publicado por ${noticia.fuente}.`, 220);
      const categoria = clasificarCategoria(titulo, linea);
      const lanzamiento = ['models', 'products'].includes(categoria) && esLanzamiento(titulo);
      return {
        id: `${semana.week}-${String(indice + 1).padStart(2, '0')}`,
        n: noticia.n,
        date: noticia.fecha,
        company: noticia.empresa,
        category: categoria,
        is_release: lanzamiento,
        ...(noticia.n >= 3 ? { hot: true } : {}),
        url: noticia.url,
        title: { es: titulo },
        line: { es: linea },
        og: { es: recortar(titulo, 86) },
      };
    }),
  };
  const errores = erroresSemana(objeto);
  if (errores.length) throw new Error(`Semana no válida: ${errores.join(', ')}`);
  return objeto;
}

async function descargarFuente(fuente) {
  let ultimo;
  for (let intento = 0; intento < 2; intento += 1) {
    try {
      const res = await fetch(fuente.url, {
        headers: { 'user-agent': 'NoticiasSemanales/1.0 (+resumen semanal de IA)' },
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return analizarFeed(await res.text(), fuente);
    } catch (e) {
      ultimo = e;
      if (intento === 0) await new Promise((r) => setTimeout(r, 900));
    }
  }
  throw ultimo;
}

async function descargarFuentes(fuentes) {
  const resultados = await Promise.allSettled(fuentes.map((fuente) => descargarFuente(fuente)));
  const noticias = [];
  let correctas = 0;
  resultados.forEach((resultado, indice) => {
    if (resultado.status === 'fulfilled') {
      correctas += 1;
      noticias.push(...resultado.value);
    } else {
      console.warn(`Aviso: no se pudo leer ${fuentes[indice].nombre}: ${resultado.reason?.message ?? resultado.reason}`);
    }
  });
  if (!correctas) throw new Error('No se pudo leer ninguna fuente.');
  return { noticias, fuentes: correctas };
}

function dentroDe(fecha, semana) {
  return fecha >= semana.from && fecha <= semana.to;
}

function fusionar(anteriores, nuevas) {
  const vistos = new Set();
  const resultado = [];
  for (const noticia of [...anteriores, ...nuevas]) {
    const clave = claveUrl(noticia.url) || normalizar(noticia.titulo);
    if (!clave || vistos.has(clave)) continue;
    vistos.add(clave);
    resultado.push(noticia);
  }
  return resultado.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

function leerJson(archivo, defecto) {
  if (!fs.existsSync(archivo)) return defecto;
  return JSON.parse(fs.readFileSync(archivo, 'utf8'));
}

function noticiasDeSemana(noticias, semana, empresas) {
  return noticias
    .filter((noticia) => dentroDe(noticia.fecha, semana) && tieneInteresIA(noticia.titulo, noticia.linea))
    .map((noticia) => ({ ...noticia, empresa: detectarEmpresa(noticia.titulo, noticia.linea, empresas) }));
}

async function recoger(opciones) {
  const semana = intervaloSemana(opciones.semana ?? semanaISO().week);
  const fuentes = leerJson(opciones.fuentes, []);
  const empresas = leerJson(EMPRESAS, []);
  const descarga = await descargarFuentes(fuentes);
  const candidatas = noticiasDeSemana(descarga.noticias, semana, empresas);
  const archivo = path.join(opciones.cache, `${semana.week}.json`);
  const previo = leerJson(archivo, { noticias: [] });
  const noticias = fusionar(previo.noticias ?? [], candidatas);
  await fsp.mkdir(opciones.cache, { recursive: true });
  await fsp.writeFile(archivo, `${JSON.stringify({
    week: semana.week,
    from: semana.from,
    to: semana.to,
    updatedAt: new Date().toISOString(),
    fuentes: Math.max(previo.fuentes ?? 0, descarga.fuentes),
    noticias,
  }, null, 2)}\n`);
  console.log(`Semana ${semana.week}: ${candidatas.length} noticias nuevas, ${noticias.length} candidatas guardadas.`);
}

async function publicarSemana(opciones) {
  const semana = intervaloSemana(opciones.semana ?? semanaAnterior().week);
  const archivoCache = path.join(opciones.cache, `${semana.week}.json`);
  let cache = leerJson(archivoCache, null);
  if (!cache?.noticias?.length) {
    console.warn(`Sin caché para ${semana.week}; se consultan las fuentes ahora.`);
    const fuentes = leerJson(opciones.fuentes, []);
    const empresas = leerJson(EMPRESAS, []);
    const descarga = await descargarFuentes(fuentes);
    cache = {
      week: semana.week,
      noticias: noticiasDeSemana(descarga.noticias, semana, empresas),
      fuentes: descarga.fuentes,
    };
    if (!opciones.simular) {
      await fsp.mkdir(opciones.cache, { recursive: true });
      await fsp.writeFile(archivoCache, `${JSON.stringify({
        week: semana.week,
        from: semana.from,
        to: semana.to,
        updatedAt: new Date().toISOString(),
        fuentes: cache.fuentes,
        noticias: cache.noticias,
      }, null, 2)}\n`);
    }
  }
  const objeto = crearSemana({
    semana,
    noticias: cache.noticias,
    fuentes: cache.fuentes ?? 0,
    candidatas: cache.noticias.length,
    maxNoticias: opciones.max,
  });
  if (objeto.items.length < (opciones.min ?? MIN_NOTICIAS)) {
    throw new Error(`Solo hay ${objeto.items.length} noticias para ${semana.week}; no se publica una semana vacía.`);
  }
  const destino = path.join(opciones.salida, `${semana.week}.json`);
  if (fs.existsSync(destino) && !opciones.forzar) {
    console.log(`La semana ${semana.week} ya existe; no se toca. Usa --forzar para regenerarla.`);
    return;
  }
  if (opciones.simular) {
    console.log(`Semana ${semana.week}: ${objeto.items.length} noticias de ${objeto.candidatas} candidatas (${objeto.fuentes} fuentes).`);
    for (const noticia of objeto.items.slice(0, 8)) {
      console.log(`- [${noticia.category}] ${noticia.company}: ${noticia.title.es}`);
    }
    return;
  }
  await fsp.mkdir(opciones.salida, { recursive: true });
  await fsp.writeFile(destino, `${JSON.stringify(objeto, null, 2)}\n`);
  console.log(`Escrita ${path.relative(RAIZ, destino)}: ${objeto.items.length} noticias.`);
}

function opcionesCLI() {
  const args = process.argv.slice(2);
  const opciones = {
    modo: 'publicar',
    semana: null,
    forzar: false,
    simular: false,
    fuentes: FUENTES,
    salida: SEMANAS,
    cache: CACHE,
    max: MAX_NOTICIAS,
    min: MIN_NOTICIAS,
  };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--recoger' || arg === '--collect') opciones.modo = 'recoger';
    else if (arg === '--publicar' || arg === '--generate') opciones.modo = 'publicar';
    else if (arg === '--semana' || arg === '--week') opciones.semana = args[++i];
    else if (arg === '--forzar' || arg === '--force') opciones.forzar = true;
    else if (arg === '--simular' || arg === '--dry-run') opciones.simular = true;
    else if (arg === '--fuentes' || arg === '--sources') opciones.fuentes = path.resolve(args[++i]);
    else if (arg === '--salida' || arg === '--out') opciones.salida = path.resolve(args[++i]);
    else if (arg === '--cache') opciones.cache = path.resolve(args[++i]);
    else if (arg === '--max') opciones.max = Number(args[++i]);
    else if (arg === '--min') opciones.min = Number(args[++i]);
    else if (arg === '--help' || arg === '-h') {
      console.log(`Uso:
  npm run recoger                         recoge noticias de la semana actual
  npm run publicar                        publica la última semana completa
  npm run publicar -- --semana 2026-49    publica una semana concreta
  npm run publicar -- --forzar            regenera aunque exista
  npm run publicar -- --simular           muestra el resultado sin escribir
  --fuentes <archivo>                     usa otra lista de fuentes
  --salida <carpeta>                      escribe en otra carpeta
  --max <n> / --min <n>                   límites de noticias`);
      process.exit(0);
    }
  }
  return opciones;
}

const esCLI = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (esCLI) {
  const opciones = opcionesCLI();
  try {
    if (opciones.modo === 'recoger') await recoger(opciones);
    else await publicarSemana(opciones);
  } catch (e) {
    console.error(`Error: ${e.message}`);
    process.exitCode = 1;
  }
}
