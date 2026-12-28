# Noticias Semanales

Resumen semanal de novedades de Inteligencia Artificial, en español. Cada
semana se leen medios y fuentes públicas en español; el lunes tienes aquí las
noticias que de verdad importan, agrupadas por tema, con su fuente y sin ruido.

La web está pensada para publicarse sola: recoge fuentes, genera la semana,
construye el sitio estático y lo deja listo para desplegar sin intervención manual.

Publicada en <https://jlmf12.github.io/noticias-semanales/>.

## Cómo funciona

1. Cada día, `npm run recoger` lee las fuentes de `data/fuentes.json` y guarda
   las candidatas en `data/candidatas/<semana>.json`.
2. Los lunes, `npm run publicar` agrupa las noticias de la última semana
   completa, descarta duplicados y escribe `data/weeks/<semana>.json`.
3. El build genera una página por semana, el mapa de lanzamientos y las imágenes
   para compartir.
4. El 🔥 marca las noticias de las que hablan tres o más fuentes a la vez.

## Actualización automática

Los flujos de GitHub Actions se ejecutan solos:

- `actualizar.yml` recoge noticias cada día a las 06:15 UTC y publica la última
  semana completa los lunes a las 07:45 UTC.
- cuando publica una semana nueva, guarda los datos, actualiza el índice del
  README y deja el paquete `noticias-semanales.zip` como artefacto.
- cada ejecución despliega la web en GitHub Pages, también las diarias de
  recogida. Así, si un despliegue falla por un error temporal de Pages, se
  reintenta en la misma ejecución y, si aun así no sale, se corrige solo al día
  siguiente.
- `deploy.yml` despliega automáticamente los cambios manuales que lleguen a
  `main`.

No hace falta intervenir cada semana. Si la rama `main` está protegida, hay que
permitir que GitHub Actions haga push o conceder los permisos equivalentes.

Para hacerlo a mano:

```bash
npm run recoger
npm run publicar
npm run publicar -- --semana 2026-49
npm run publicar -- --forzar
```

Las fuentes están en `data/fuentes.json`; cada entrada necesita `nombre`, `url`
e `idioma`. Si una fuente falla, el proceso avisa y sigue con las demás. Si no
hay suficientes noticias, no se publica una semana vacía.

## Puesta en marcha

Necesitas Node.js 22 o superior.

```bash
npm install
npm run dev      # servidor local
npm test         # pruebas
npm run build    # genera dist/
```

Para subirlo a un servidor estático, genera el paquete completo:

```bash
npm run paquete
```

Eso crea `publicar/sitio/` (los archivos tal cual) y
`publicar/noticias-semanales.zip` (los mismos archivos comprimidos), además de
`publicar/LEEME.txt` y `publicar/manifiesto.json`. El paquete se construye para
la raíz del dominio. Si la web vivirá en una subcarpeta:

```bash
npm run paquete -- --base /noticias
```

Y para cambiar el dominio de las URLs canónicas y de las imágenes para
compartir:

```bash
npm run paquete -- --site https://tudominio.com
```

El despliegue calcula la ruta base a partir del nombre del repositorio. Para un
dominio propio, define las variables del repositorio `ASTRO_SITE` (por ejemplo,
`https://noticias.tudominio.com`) y, si hace falta, `ASTRO_BASE`. En local el
sitio se sirve desde la raíz. Para el paquete estático, `npm run paquete` usa la
raíz del dominio salvo que se indique `--base` y `--site`.

## Estructura

- `data/weeks/*.json`: noticias de cada semana, con titulares en español.
- `data/candidatas/*.json`: caché diaria de noticias antes de agruparlas.
- `data/fuentes.json`: medios y fuentes RSS que se consultan.
- `data/empresas.json`: empresas y alias para reconocer protagonistas.
- `scripts/actualizar-noticias.mjs`: recogida diaria y publicación semanal.
- `scripts/empaquetar.mjs`: genera la carpeta y el ZIP para el servidor.
- `publicar/`: paquete listo para subir; se genera y no se versiona.
- `.github/workflows/actualizar.yml`: programación diaria y semanal.
- `.github/workflows/deploy.yml`: pruebas, build y publicación en GitHub Pages.
- `src/pages/`: portada, `semana/[week]`, `privacidad` e imágenes OG.
- `src/components/`: cabecera, mapa de calor, semanas y pie.
- `src/lib/textos.js`: todos los textos visibles, en español.
- `src/styles/amable.css`: diseño en azules oscuros degradados y tipografía legible.
- `tests/`: pruebas de datos, rutas, HTML generado, imágenes OG y generador.
- `public/jj-code-studio.png`: logo transparente de J&J Code Studio, centrado en la parte superior de la web.

## Marca

El logo de J&J Code Studio aparece centrado en la parte superior de todas las
páginas. El pie termina con el aviso `©J&J CODE STUDIO 2026`.

## Semanas

<!-- index -->
- [2026-52 · 2026-12-21 – 2026-12-27](semana/2026-52/) — Anthropic actualiza sus normas para controlar mejor los grupos de agentes de IA
- [2026-51 · 2026-12-14 – 2026-12-20](semana/2026-51/) — Adobe vivía de lo difícil que era usar Photoshop. Su problema es que ahora la IA se lo pone fácil a todo el mundo
- [2026-50 · 2026-12-07 – 2026-12-13](semana/2026-50/) — Dario Amodei, de Anthropic, persona del año de la revista ‘Time’
- [2026-49 · 2026-11-30 – 2026-12-06](semana/2026-49/) — Anthropic y OpenAI dicen haber levantado el pie del acelerador con la IA. China no quiere seguirles
- [2026-48 · 2026-11-23 – 2026-11-29](semana/2026-48/) — Publicada una prueba Lean de la hipótesis de Riemann
- [2026-47 · 2026-11-16 – 2026-11-22](semana/2026-47/) — OpenAI presenta ChatGPT Wallet para compras de agentes
- [2026-46 · 2026-11-09 – 2026-11-15](semana/2026-46/) — Anthropic lanza Claude Meetings, Whiteboards, Sheets y herramientas de datos
- [2026-45 · 2026-11-02 – 2026-11-08](semana/2026-45/) — Anthropic declara 895.000 millones de dólares en compromisos de gasto y una pérdida neta trimestral de 23.300 millones
- [2026-44 · 2026-10-26 – 2026-11-01](semana/2026-44/) — Mistral Large 4 con código abierto y precio más bajo en Ollama
- [2026-43 · 2026-10-19 – 2026-10-25](semana/2026-43/) — MiniMax M3.1 Flash disponible en Ollama con contexto de 1M de tokens
- [2026-42 · 2026-10-12 – 2026-10-18](semana/2026-42/) — Informe de Anthropic sobre acciones no intencionadas de Claude provoca respuesta de la Casa Blanca
- [2026-41 · 2026-10-05 – 2026-10-11](semana/2026-41/) — Reflection presenta el modelo de código abierto Beam para codificación y cargas de trabajo agénticas
- [2026-40 · 2026-09-28 – 2026-10-04](semana/2026-40/) — Anthropic lanza Claude Sonnet 5.5
- [2026-39 · 2026-09-21 – 2026-09-27](semana/2026-39/) — OpenAI presenta los modelos GPT-6 Sol y Luna
- [2026-38 · 2026-09-14 – 2026-09-20](semana/2026-38/) — Apple lanza iOS 27 con el asistente Siri AI reconstruido
- [2026-37 · 2026-09-07 – 2026-09-13](semana/2026-37/) — Meta presenta el agente personal de IA Muse
- [2026-36 · 2026-08-31 – 2026-09-06](semana/2026-36/) — OpenAI lanza GPT-6 Astra, el primer modelo de nivel crítico de ciberseguridad
- [2026-35 · 2026-08-24 – 2026-08-30](semana/2026-35/) — Google presenta Gemini Omni 1.1 Flash con nuevos controles de vídeo
- [2026-34 · 2026-08-17 – 2026-08-23](semana/2026-34/) — Stripe adquiriría OpenRouter por más de 7.000 M$
- [2026-33 · 2026-08-10 – 2026-08-16](semana/2026-33/) — Meta publica el modelo agéntico de pesos abiertos Muse Glimmer
- [2026-32 · 2026-08-03 – 2026-08-09](semana/2026-32/) — DeepSeek lanza la versión de producción de V4 Flash
- [2026-31 · 2026-07-27 – 2026-08-02](semana/2026-31/) — Google lanza el modelo musical Lyria 3.5 con edición por secciones
- [2026-30 · 2026-07-20 – 2026-07-26](semana/2026-30/) — Google desarrollaría un chip Frozen v2 para Gemini
- [2026-29 · 2026-07-13 – 2026-07-19](semana/2026-29/) — Apple demanda a OpenAI por supuesto robo de secretos comerciales de hardware
- [2026-28 · 2026-07-06 – 2026-07-12](semana/2026-28/) — Meta lanza Muse Image para la generación de imágenes con IA
- [2026-27 · 2026-06-29 – 2026-07-05](semana/2026-27/) — Anthropic fija el precio de Fable 5 en 10/50 dólares por millón de tokens después del 7 de julio
- [2026-26 · 2026-06-22 – 2026-06-28](semana/2026-26/) — Anthropic lanza Claude Tag para integrar Claude en Slack como miembro del equipo
- [2026-25 · 2026-06-15 – 2026-06-21](semana/2026-25/) — Midjourney revela un escáner de ultrasonido de cuerpo completo y planes de spa
<!-- /index -->

## Licencia

Código bajo licencia MIT (ver `LICENSE`). Textos bajo CC BY 4.0.
©J&J CODE STUDIO 2026.
