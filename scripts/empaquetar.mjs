#!/usr/bin/env node
// scripts/empaquetar.mjs — construye la web y prepara una carpeta y un ZIP
// listos para subir a cualquier servidor estático.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(RAIZ, 'dist');
const PUBLICAR = path.join(RAIZ, 'publicar');
const SITIO = path.join(PUBLICAR, 'sitio');
const ZIP = path.join(PUBLICAR, 'noticias-semanales.zip');

function leerArgumento(nombre, defecto) {
  const i = process.argv.indexOf(nombre);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : defecto;
}

function normalizarBase(valor) {
  const limpio = String(valor || '/').trim();
  if (limpio === '/') return '/';
  return `/${limpio.replace(/^\/+/, '').replace(/\/+$/, '')}`;
}

function normalizarSitio(valor) {
  const url = new URL(valor);
  return url.toString().replace(/\/$/, '');
}

function listarArchivos(directorio) {
  const archivos = [];
  for (const entrada of fs.readdirSync(directorio, { withFileTypes: true })) {
    const completo = path.join(directorio, entrada.name);
    if (entrada.isDirectory()) archivos.push(...listarArchivos(completo));
    else if (entrada.isFile()) archivos.push(completo);
  }
  return archivos.sort();
}

const TABLA_CRC = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  TABLA_CRC[n] = c >>> 0;
}

function crc32(datos) {
  let c = 0xffffffff;
  for (const byte of datos) c = TABLA_CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function fechaDos(fecha) {
  const hora = (fecha.getHours() << 11) | (fecha.getMinutes() << 5) | (fecha.getSeconds() >> 1);
  const dia = ((fecha.getFullYear() - 1980) << 9) | ((fecha.getMonth() + 1) << 5) | fecha.getDate();
  return { hora, dia };
}

// ZIP sin compresión: suficiente para un sitio estático y sin dependencias.
function crearZip(archivos) {
  const locales = [];
  const centrales = [];
  let desplazamiento = 0;

  for (const archivo of archivos) {
    const nombre = path.relative(SITIO, archivo).split(path.sep).join('/');
    const nombreBuffer = Buffer.from(nombre, 'utf8');
    const datos = fs.readFileSync(archivo);
    const crc = crc32(datos);
    const { hora, dia } = fechaDos(fs.statSync(archivo).mtime);
    const banderas = 0x0800; // nombres en UTF-8

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(banderas, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(hora, 10);
    local.writeUInt16LE(dia, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(datos.length, 18);
    local.writeUInt32LE(datos.length, 22);
    local.writeUInt16LE(nombreBuffer.length, 26);
    local.writeUInt16LE(0, 28);
    locales.push(local, nombreBuffer, datos);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(banderas, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(hora, 12);
    central.writeUInt16LE(dia, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(datos.length, 20);
    central.writeUInt32LE(datos.length, 24);
    central.writeUInt16LE(nombreBuffer.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(desplazamiento, 42);
    centrales.push(central, nombreBuffer);

    desplazamiento += local.length + nombreBuffer.length + datos.length;
  }

  const contenidoCentral = Buffer.concat(centrales);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(0, 4);
  fin.writeUInt16LE(0, 6);
  fin.writeUInt16LE(archivos.length, 8);
  fin.writeUInt16LE(archivos.length, 10);
  fin.writeUInt32LE(contenidoCentral.length, 12);
  fin.writeUInt32LE(desplazamiento, 16);
  fin.writeUInt16LE(0, 20);

  return Buffer.concat([...locales, contenidoCentral, fin]);
}

function formatearBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(`Uso:
  npm run paquete                         construye para la raíz del dominio
  npm run paquete -- --base /noticias     construye para una subcarpeta
  npm run paquete -- --site https://...   cambia el dominio de las URLs canónicas`);
  process.exit(0);
}

const base = normalizarBase(leerArgumento('--base', '/'));
const sitio = normalizarSitio(leerArgumento('--site', process.env.ASTRO_SITE || 'http://localhost:4321'));

console.log(`Construyendo Noticias Semanales para ${sitio}${base === '/' ? '/' : `${base}/`}...`);
const astro = path.join(RAIZ, 'node_modules', 'astro', 'astro.js');
const build = spawnSync(process.execPath, [astro, 'build'], {
  cwd: RAIZ,
  env: { ...process.env, ASTRO_BASE: base, ASTRO_SITE: sitio },
  stdio: 'inherit',
});
if (build.status !== 0) throw new Error('La construcción de Astro ha fallado.');

fs.rmSync(SITIO, { recursive: true, force: true });
fs.mkdirSync(PUBLICAR, { recursive: true });
fs.cpSync(DIST, SITIO, { recursive: true });
fs.writeFileSync(path.join(SITIO, '.nojekyll'), '');

const archivos = listarArchivos(SITIO);
const bytes = archivos.reduce((total, archivo) => total + fs.statSync(archivo).size, 0);
const paginas = archivos.filter((archivo) => archivo.endsWith(`${path.sep}index.html`)).length;
const zip = crearZip(archivos);
fs.writeFileSync(ZIP, zip);
const hash = crypto.createHash('sha256').update(zip).digest('hex');
const generado = new Date().toISOString();

fs.writeFileSync(path.join(PUBLICAR, 'LEEME.txt'), `Noticias Semanales — paquete para servidor
Generado: ${generado}
Sitio: ${sitio}
Ruta base: ${base}

Contenido:
- sitio/: todos los archivos estáticos, tal cual se suben al servidor.
- noticias-semanales.zip: los mismos archivos comprimidos.
- manifiesto.json: recuento, tamaño y huella del paquete.

Cómo publicarlo:
1. Sube el contenido de sitio/ a la carpeta pública del servidor.
2. Si usas el ZIP, descomprímelo en esa misma carpeta.
3. La portada es index.html; no hace falta Node.js ni base de datos.

Importante:
- Este paquete está construido para ${base === '/' ? 'la raíz del dominio' : `la subcarpeta ${base}`}.
- Si la web vivirá en otra ruta, vuelve a generarlo con:
  npm run paquete -- --base /nombre-de-la-carpeta
- Para cambiar el dominio de las URLs canónicas:
  npm run paquete -- --site https://tudominio.com
`);

fs.writeFileSync(path.join(PUBLICAR, 'manifiesto.json'), `${JSON.stringify({
  nombre: 'Noticias Semanales',
  generado,
  sitio,
  base,
  paginas,
  archivos: archivos.length,
  bytes,
  zip: path.basename(ZIP),
  zipBytes: zip.length,
  sha256: hash,
}, null, 2)}\n`);

console.log(`Listo: ${paginas} páginas, ${archivos.length} archivos, ${formatearBytes(bytes)}.`);
console.log(`Carpeta: ${path.relative(RAIZ, SITIO)}`);
console.log(`ZIP:     ${path.relative(RAIZ, ZIP)} (${formatearBytes(zip.length)})`);
console.log(`SHA-256: ${hash}`);
