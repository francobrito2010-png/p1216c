(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const D = window.CORK, LANGS = ['pt', 'en', 'es'];
  let lang = new URLSearchParams(location.search).get('lang');
  if (!LANGS.includes(lang)) { try { lang = localStorage.getItem('ck-lang'); } catch {} }
  if (!LANGS.includes(lang)) lang = (navigator.languages || [navigator.language]).map(l => (l || '').slice(0, 2)).find(l => LANGS.includes(l)) || 'en';
  document.documentElement.classList.add('js');

  const get = k => k.split('.').reduce((o, p) => o && o[p], D[lang]);
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const euro = n => lang == 'en' ? '€' + n : n + ' €';

  function pintar() {
    const t = D[lang];
    document.documentElement.lang = lang == 'pt' ? 'pt-PT' : lang;
    $$('[data-t]').forEach(e => e.textContent = get(e.dataset.t) || '');
    $$('[data-t-alt]').forEach(e => e.alt = get(e.dataset.tAlt) || '');
    $$('.idiomas a').forEach(a => a.classList.toggle('on', a.dataset.lang == lang));
    $('#carta-img').src = `img/carta-${lang}.webp`;
    $('#carta-m').srcset = `img/carta-${lang}-m.webp`;
    $('#credenciales').replaceChildren(...t.chef.credenciales.map(c => el('li', { textContent: c })));
    $('#platos').replaceChildren(...D.platos.map(p => el('article', { className: 'plato' },
      el('img', { src: `img/${p.img}-s.webp`, srcset: `img/${p.img}-s.webp 640w, img/${p.img}.webp 1280w`, sizes: '330px', alt: p[lang][0], loading: 'lazy' }),
      el('h3', {}, p[lang][0], ...(p.precio ? [el('b', { textContent: euro(p.precio) })] : [])),
      el('p', { textContent: p[lang][1] }))));
    $('#puntos').replaceChildren(...D.platos.map(() => el('i')));
    puntos();
    $('#notas').replaceChildren(...D.notas.map(n => el('li', {}, el('b', { textContent: lang == 'en' ? n.nota.replace(',', '.') : n.nota }), el('span', { textContent: n[lang] }))));
    $('#citas').replaceChildren(...D.opiniones.map(o => {
      const c = el('article', { className: 'cita' }, el('p', { textContent: '“' + (o[lang] || o.original) + '”' }));
      if (o.idioma != lang && o[lang] && o[lang] != o.original) c.append(el('p', { className: 'orig', textContent: t.opinioes.original + ': “' + o.original + '”' }));
      c.append(el('footer', {}, el('a', { href: o.url, target: '_blank', rel: 'noopener', textContent: o.autor + ' · ' + o.fuente })));
      return c;
    }));
    $$('#reels .reel span').forEach((s, i) => s.textContent = t.videos.titulos[i]);
    $$('.slide p').forEach((p, i) => { p.firstChild.textContent = t.videos.titulos[i]; p.lastChild.textContent = t.videos.desliza; });
    estado();
  }

  function estado() {
    const e = $('#estado'), h = D.horas;
    if (!h) { e.textContent = ''; return; }
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
    const m = +p.slice(0, 2) * 60 + +p.slice(3);
    const abierto = m >= h[0] && m < h[1];
    e.classList.toggle('cerrado', !abierto);
    e.textContent = get(abierto ? 'hero.aberto' : 'hero.fechado');
  }

  function puntos() {
    const c = $('#platos'), max = c.scrollWidth - c.clientWidth, ps = $$('#puntos i');
    const i = max > 0 ? Math.round(c.scrollLeft / max * (ps.length - 1)) : 0;
    ps.forEach((p, n) => p.classList.toggle('on', n == i));
  }
  $('#platos').addEventListener('scroll', puntos, { passive: true });

  // cabecera
  const top_ = $('#top-bar'), fija = () => top_.classList.toggle('fija', scrollY > 40 && $('#menu').hidden);
  addEventListener('scroll', fija, { passive: true }); fija();

  // menú
  const menu = $('#menu'), btn = $('#abrir-menu');
  const abrir = v => { menu.hidden = !v; btn.setAttribute('aria-expanded', v); document.body.style.overflow = v ? 'hidden' : ''; fija(); };
  btn.onclick = () => abrir(menu.hidden);
  menu.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return;
    if (a.dataset.lang) {
      e.preventDefault(); lang = a.dataset.lang;
      try { localStorage.setItem('ck-lang', lang); } catch {}
      history.replaceState(null, '', '?lang=' + lang + location.hash); pintar();
    }
    abrir(false);
  });
  $('.btn-carta').addEventListener('click', () => abrir(false));
  addEventListener('keydown', e => { if (e.key == 'Escape' && !menu.hidden) abrir(false); });

  // visor de carta y fotos
  const visor = $('#visor'), vin = $('#visor-in'), vimg = $('#visor-img');
  const ver = (src, alt) => { vimg.src = src; vimg.alt = alt; vin.classList.remove('zoom'); visor.showModal(); };
  const verCarta = () => ver($('#carta-img').currentSrc, get('nav.carta'));
  $('#hoja').onclick = verCarta;
  $('#hoja').onkeydown = e => { if (e.key == 'Enter' || e.key == ' ') { e.preventDefault(); verCarta(); } };
  vimg.onclick = e => {
    const r = vimg.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    if (vin.classList.toggle('zoom')) { vin.scrollLeft = vimg.offsetWidth * fx - vin.clientWidth / 2; vin.scrollTop = vimg.offsetHeight * fy - vin.clientHeight / 2; }
  };
  vin.onclick = e => { if (e.target == vin) visor.close(); };

  // galería
  $('#grid').append(...D.galeria.map(n => {
    const i = el('img', { src: `img/${n}-s.webp`, alt: 'Cork Kitchen', loading: 'lazy', tabIndex: 0 });
    i.onclick = () => ver(`img/${n}.webp`, 'Cork Kitchen');
    i.onkeydown = e => { if (e.key == 'Enter') i.onclick(); };
    return i;
  }));

  // mini instagram
  const vr = $('#visor-reels'), rin = $('#reels-in');
  const obs = new IntersectionObserver(es => es.forEach(x => {
    const v = x.target.querySelector('video');
    if (x.isIntersecting && vr.open) v.play().catch(() => {}); else v.pause();
  }), { root: rin, threshold: .65 });
  for (let n = 1; n <= 6; n++) {
    const v = el('video', { src: `video/r${n}.mp4`, poster: `img/r${n}.webp`, controls: true, playsInline: true, preload: 'none', loop: true });
    v.setAttribute('controlslist', 'nodownload');
    const s = el('div', { className: 'slide' }, v, el('p', {}, document.createTextNode(''), el('small')));
    rin.append(s); obs.observe(s);
    const card = el('div', { className: 'reel', role: 'button', tabIndex: 0 }, el('img', { src: `img/r${n}.webp`, alt: '', loading: 'lazy' }), el('span'));
    card.onclick = () => { vr.showModal(); rin.scrollTop = s.offsetTop; v.muted = false; v.play().catch(() => {}); };
    card.onkeydown = e => { if (e.key == 'Enter') card.onclick(); };
    $('#reels').append(card);
  }
  vr.addEventListener('close', () => $$('.slide video').forEach(v => v.pause()));

  // aparición suave
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('ve'); io.unobserve(x.target); } }), { rootMargin: '0px 0px -6% 0px' });
  $$('.rv').forEach(e => io.observe(e));

  pintar();
  setInterval(estado, 60000);
})();
