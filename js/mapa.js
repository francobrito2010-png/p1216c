/* Mapa dinámico: la imagen abre un mapa a pantalla completa (arrastrar, pellizcar, zoom). Teselas OSM teñidas con la paleta. */
(() => {
  const card = document.querySelector('.mapa');
  if (!card) return;
  const L = {
    pt: ['Explorar o mapa', 'Fechar', 'Como chegar', 'Voltar ao Cork'],
    en: ['Explore the map', 'Close', 'Directions', 'Back to Cork'],
    es: ['Explorar el mapa', 'Cerrar', 'Cómo llegar', 'Volver a Cork']
  };
  const t = () => L[document.documentElement.lang.slice(0, 2)] || L.pt;
  const LAT = 38.7108714, LON = -9.1384286, ZMIN = 13, ZMAX = 19, Z0 = 17;
  const HOME = { x: (LON + 180) / 360 * 256, y: (1 - Math.asinh(Math.tan(LAT * Math.PI / 180)) / Math.PI) / 2 * 256 };

  const abre = document.createElement('button');
  abre.type = 'button'; abre.className = 'mapa-abre';
  abre.innerHTML = '<i class="mapa-onda" aria-hidden="true"></i><span></span>';
  card.appendChild(abre);
  const rotulo = () => abre.lastChild.textContent = t()[0];
  rotulo();
  new MutationObserver(rotulo).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  // mismo teñido que la imagen estática
  const lut = [...Array(256)].map((_, i) => {
    const [a, b, k] = i < 185 ? [[64, 35, 21], [205, 179, 145], i / 185] : [[205, 179, 145], [246, 239, 226], (i - 185) / 70];
    return a.map((v, j) => v + (b[j] - v) * k);
  });
  const cache = new Map();
  function tesela(z, x, y) {
    const key = z + '/' + x + '/' + y;
    let c = cache.get(key);
    if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = 256;
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, 256, 256), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        const q = lut[(p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000 | 0];
        p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2];
      }
      g.putImageData(d, 0, 0);
      pinta();
    };
    im.onerror = () => cache.delete(key);
    im.src = 'https://tile.openstreetmap.org/' + key + '.png';
    cache.set(key, c);
    return c;
  }

  let dlg, cv, pin, z, cx, cy, raf = 0;
  function pinta() {
    if (!dlg || !dlg.open || raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const w = cv.clientWidth, h = cv.clientHeight, r = Math.min(devicePixelRatio || 1, 2);
      if (cv.width !== w * r || cv.height !== h * r) { cv.width = w * r; cv.height = h * r; }
      const g = cv.getContext('2d');
      g.setTransform(r, 0, 0, r, 0, 0);
      g.fillStyle = '#ece0cb'; g.fillRect(0, 0, w, h);
      const tz = Math.min(ZMAX, Math.round(z)), n = 2 ** tz, s = 2 ** z / n * 256, k = 2 ** z;
      const ox = w / 2 - cx * k, oy = h / 2 - cy * k;
      for (let x = Math.floor(-ox / s); x * s + ox < w; x++)
        for (let y = Math.floor(-oy / s); y * s + oy < h; y++)
          g.drawImage(tesela(tz, x, y), ox + x * s, oy + y * s, s + .5, s + .5);
      pin.style.transform = `translate(${ox + HOME.x * k}px,${oy + HOME.y * k}px)`;
    });
  }
  function zoom(nz, px = cv.clientWidth / 2, py = cv.clientHeight / 2) {
    nz = Math.max(ZMIN, Math.min(ZMAX, nz));
    const dx = px - cv.clientWidth / 2, dy = py - cv.clientHeight / 2, f = 1 / 2 ** z - 1 / 2 ** nz;
    cx += dx * f; cy += dy * f; z = nz; pinta();
  }
  function crea() {
    dlg = document.createElement('dialog');
    dlg.className = 'mapa-vivo';
    dlg.innerHTML = '<canvas></canvas><div class="mv-pin" aria-hidden="true"><i class="mapa-onda"></i><b>Cork Kitchen</b></div>'
      + '<button type="button" class="mv-x">✕</button>'
      + '<div class="mv-z"><button type="button" data-z="1" aria-label="+">+</button><button type="button" data-z="-1" aria-label="−">−</button><button type="button" data-z="0">◎</button></div>'
      + '<div class="mv-pie"><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent('Cork Kitchen, Rua da Vitória 90, Lisboa') + '"></a><small>© OpenStreetMap</small></div>';
    document.body.appendChild(dlg);
    cv = dlg.querySelector('canvas'); pin = dlg.querySelector('.mv-pin');
    dlg.querySelector('.mv-x').onclick = () => dlg.close();
    dlg.addEventListener('close', () => document.documentElement.classList.remove('mapa-on'));
    dlg.querySelector('.mv-z').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.z === '0') { cx = HOME.x; cy = HOME.y; z = Z0; pinta(); } else zoom(z + +b.dataset.z);
    };
    const dedos = new Map();
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); dedos.set(e.pointerId, [e.offsetX, e.offsetY]); });
    cv.addEventListener('pointermove', e => {
      const a = dedos.get(e.pointerId); if (!a) return;
      const b = [e.offsetX, e.offsetY];
      if (dedos.size === 1) { cx -= (b[0] - a[0]) / 2 ** z; cy -= (b[1] - a[1]) / 2 ** z; pinta(); }
      else if (dedos.size === 2) {
        const o = [...dedos].find(([id]) => id !== e.pointerId)[1];
        const d0 = Math.hypot(a[0] - o[0], a[1] - o[1]), d1 = Math.hypot(b[0] - o[0], b[1] - o[1]);
        cx -= (b[0] - a[0]) / 2 / 2 ** z; cy -= (b[1] - a[1]) / 2 / 2 ** z;
        if (d0 > 0 && d1 > 0) zoom(z + Math.log2(d1 / d0), (b[0] + o[0]) / 2, (b[1] + o[1]) / 2);
      }
      dedos.set(e.pointerId, b);
    });
    const suelta = e => dedos.delete(e.pointerId);
    cv.addEventListener('pointerup', suelta); cv.addEventListener('pointercancel', suelta);
    cv.addEventListener('wheel', e => { e.preventDefault(); zoom(z - e.deltaY / 300, e.offsetX, e.offsetY); }, { passive: false });
    cv.addEventListener('dblclick', e => zoom(z + 1, e.offsetX, e.offsetY));
    addEventListener('resize', pinta);
  }
  card.addEventListener('click', () => {
    if (!dlg) crea();
    const s = t();
    dlg.querySelector('.mv-x').setAttribute('aria-label', s[1]);
    dlg.querySelector('[data-z="0"]').setAttribute('aria-label', s[3]);
    dlg.querySelector('.mv-pie a').textContent = s[2];
    cx = HOME.x; cy = HOME.y; z = Z0;
    document.documentElement.classList.add('mapa-on');
    dlg.showModal(); pinta();
  });
})();
