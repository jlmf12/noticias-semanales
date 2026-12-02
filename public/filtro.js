// filtro.js: filtro por empresa, globo del mapa y meses plegables.
// Sin JS la página funciona igual, solo que sin filtro.
(() => {
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ve = (el) => el.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' });
  // Abre todos los <details> (mes y semana) que contienen un elemento.
  const despliega = (el) => {
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
  };

  // Un enlace antiguo a una noticia o a una semana de un mes plegado: abrirlo antes de hacer scroll.
  const hash = decodeURIComponent(location.hash.slice(1));
  const destino = hash && document.getElementById(hash);
  if (destino && destino.closest('#setmanes')) {
    despliega(destino);
    if (destino.matches('details')) destino.open = true;
    destino.scrollIntoView({ block: 'start' });
  }
  // En la permanente de una semana que no es la más nueva: que se vea la semana compartida al abrir el enlace.
  const abre = document.getElementById('setmanes')?.dataset.obre;
  if (abre && !location.hash) {
    const s = document.getElementById(`s-${abre}`);
    if (s) ve(s);
  }

  const mp = document.querySelector('.mapa');
  if (!mp) return;
  const semanas = JSON.parse(mp.dataset.setmanes);
  const N = semanas.length;
  const scroll = mp.querySelector('.mapa-scroll');
  const celdas = [...mp.querySelectorAll('.casella')];
  const estado = { co: null, cat: null };
  mp.classList.add('js-on');
  // En el móvil la cuadrícula puede ser más ancha que la pantalla: las semanas más nuevas, a la vista.
  const alFinal = () => { scroll.scrollLeft = scroll.scrollWidth; };
  alFinal();
  document.fonts?.ready.then(alFinal);
  addEventListener('load', alFinal);

  function aplica() {
    const { co, cat } = estado;
    celdas.forEach((c) => {
      c.classList.toggle('off', !!co && c.dataset.co !== co);
    });
    mp.querySelectorAll('.empresa').forEach((b) => {
      b.classList.toggle('on', b.dataset.co === co);
      b.classList.toggle('off', !!co && b.dataset.co !== co);
      b.setAttribute('aria-pressed', String(b.dataset.co === co));
    });
    mp.querySelectorAll('.cat-btn').forEach((b) => {
      b.classList.toggle('on', b.dataset.cat === cat);
      b.setAttribute('aria-pressed', String(b.dataset.cat === cat));
    });
    document.querySelectorAll('.setmana[data-week]').forEach((d) => {
      // Un resumen (permanente de otra semana) no tiene items: dice sus empresas en data-cos.
      let alguna = d.dataset.pars !== undefined && d.dataset.pars.split('|').some((p) => {
        const [pc, pk] = p.split('~');
        return (!co || pc === co) && (!cat || pk === cat);
      });
      d.querySelectorAll('li.item').forEach((li) => {
        const ok = (!co || li.dataset.co === co) && (!cat || li.dataset.cat === cat);
        li.hidden = !ok;
        alguna ||= ok;
      });
      d.querySelectorAll('section.categoria').forEach((s) => {
        s.hidden = ![...s.querySelectorAll('li.item')].some((li) => !li.hidden);
      });
      d.hidden = !alguna;
    });
    // Un mes sin ninguna semana visible tampoco se muestra.
    document.querySelectorAll('details.mes').forEach((m) => {
      m.hidden = ![...m.querySelectorAll('.setmana[data-week]')].some((d) => !d.hidden);
    });
    // Si el filtro no deja ninguna tarjeta, se avisa en lugar de dejar la página vacía.
    const sense = document.querySelector('.sense-resultats');
    if (sense) {
      const hay = [...document.querySelectorAll('.setmana[data-week]')].some((d) => !d.hidden);
      sense.hidden = hay || (!co && !cat);
    }
  }

  // Primera tarjeta que queda visible después de filtrar, para llevar al usuario hasta ella.
  function primeraSetmanaVisible() {
    return [...document.querySelectorAll('#setmanes .setmana[data-week]')]
      .find((d) => !d.hidden && !d.closest('details.mes')?.hidden);
  }

  function baixaAlResultat() {
    const primera = primeraSetmanaVisible();
    if (primera) {
      despliega(primera);
      if (primera.matches('details.setmana')) primera.open = true;
      ve(primera);
      return;
    }
    const sense = document.querySelector('.sense-resultats');
    if (sense) ve(sense);
  }

  mp.querySelectorAll('.empresa').forEach((b) => b.addEventListener('click', () => {
    estado.co = estado.co === b.dataset.co ? null : b.dataset.co;
    aplica();
  }));

  mp.querySelectorAll('.cat-btn').forEach((b) => b.addEventListener('click', () => {
    estado.cat = estado.cat === b.dataset.cat ? null : b.dataset.cat;
    aplica();
    // Al activar una categoría, la vista baja hasta la primera tarjeta con resultados.
    if (estado.cat) baixaAlResultat();
  }));

  // El globo de una celda: la semana y los títulos de los lanzamientos (siempre textContent).
  const globo = document.createElement('div');
  globo.className = 'globus';
  globo.hidden = true;
  globo.setAttribute('role', 'tooltip');
  document.body.appendChild(globo);
  let conGlobo = null;
  const muestra = (c) => {
    globo.replaceChildren();
    const cab = document.createElement('div');
    cab.className = 'g-setmana';
    cab.textContent = c.dataset.t;
    globo.appendChild(cab);
    const titulos = JSON.parse(c.dataset.ts);
    if (titulos.length) {
      const ul = document.createElement('ul');
      for (const t of titulos) { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); }
      globo.appendChild(ul);
    }
    // Nunca sobre los nombres de empresa (izquierda) ni el título y la leyenda (arriba).
    const r = c.getBoundingClientRect();
    const izq = mp.querySelector('.empresa').getBoundingClientRect().right + 8;
    const der = scroll.getBoundingClientRect().right;
    globo.style.maxWidth = `${Math.max(120, Math.min(280, der - izq))}px`;
    globo.hidden = false;
    const w = globo.offsetWidth, h = globo.offsetHeight;
    const techo = mp.querySelector('.mapa-cap').getBoundingClientRect().bottom + 2;
    const suelo = scroll.getBoundingClientRect().bottom;
    let x = Math.min(Math.max(r.left + r.width / 2 - w / 2, izq), der - w);
    let y;
    if (r.top - 6 - h >= techo) y = r.top - 6 - h;            // arriba
    else if (r.bottom + 6 + h <= suelo) y = r.bottom + 6;     // abajo
    else {
      // No cabe ni arriba ni abajo: al lado de la celda, entre la cabecera y el pie del mapa.
      x = r.left - 8 - w >= izq ? r.left - 8 - w : Math.min(r.right + 8, der - w);
      y = Math.max(techo, Math.min(r.top + r.height / 2 - h / 2, suelo - h));
    }
    globo.style.left = `${x + scrollX}px`;
    globo.style.top = `${y + scrollY}px`;
    conGlobo = c;
  };
  const oculta = () => { globo.hidden = true; conGlobo = null; };
  addEventListener('scroll', oculta, { passive: true });
  scroll.addEventListener('scroll', oculta, { passive: true });
  addEventListener('resize', oculta);

  // Teclado: una sola celda en el orden de tabulación (la más nueva de la primera fila); las flechas se mueven.
  const cols = N;
  celdas.forEach((c) => { c.tabIndex = -1; });
  const inicial = celdas[cols - 1];
  if (inicial) inicial.tabIndex = 0;
  const enfoca = (c) => {
    celdas.forEach((x) => { x.tabIndex = -1; });
    c.tabIndex = 0;
    c.focus();
    c.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  // Un toque muestra el globo; un segundo toque en la misma celda la abre (con el dedo no hay «pasar por encima»).
  let tactil = false;
  celdas.forEach((c, k) => {
    c.addEventListener('mouseenter', () => muestra(c));
    c.addEventListener('mouseleave', oculta);
    c.addEventListener('focus', () => muestra(c));
    c.addEventListener('blur', oculta);
    c.addEventListener('pointerdown', (e) => { tactil = e.pointerType === 'touch'; });
    c.addEventListener('keydown', (e) => {
      const f = Math.floor(k / cols), i = k % cols;
      const salto = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
      let nuevo = null;
      if (salto) nuevo = celdas[(f + salto[0]) * cols + i + salto[1]];
      if (salto && (i + salto[1] < 0 || i + salto[1] >= cols)) nuevo = null;
      if (e.key === 'Home') nuevo = celdas[f * cols];
      if (e.key === 'End') nuevo = celdas[f * cols + cols - 1];
      if (salto || e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        if (nuevo) enfoca(nuevo);
      }
    });
    c.addEventListener('click', (e) => {
      if (tactil && conGlobo !== c) { e.preventDefault(); muestra(c); return; }
      tactil = false;
      // Otra semana en la permanente: el enlace navega allí.
      if (!c.getAttribute('href').startsWith('#')) return;
      e.preventDefault();
      // Una celda apagada (de otra empresa o categoría): estado coherente antes de abrirla.
      if (estado.co && estado.co !== c.dataset.co) estado.co = null;
      if (estado.cat && !document.querySelector(`details.setmana[data-week="${c.dataset.week}"] li.item[data-co="${CSS.escape(c.dataset.co)}"][data-cat="${estado.cat}"]`)) estado.cat = null;
      aplica();
      const d = document.querySelector(`details.setmana[data-week="${c.dataset.week}"]`);
      if (!d) return;
      d.hidden = false;
      despliega(d);
      d.open = true;
      d.querySelectorAll(`li.item[data-co="${CSS.escape(c.dataset.co)}"]`).forEach((li) => {
        li.classList.add('flaix');
        setTimeout(() => li.classList.remove('flaix'), 1500);
      });
      oculta();
      ve(d);
    });
  });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.casella')) oculta(); });

  aplica();
})();
