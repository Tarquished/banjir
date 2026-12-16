function mapLabels(byName, point, lake) {
  const host = $('placeNames');
  const controls = [
    'legend',
    'mapright',
    'mapScale',
    'maptools',
    'layerMenu',
    'simMarker',
    'overview',
    'focusInfo',
  ].map($);
  const priority = [
    'Bandung',
    'Bogor',
    'Sukabumi',
    'Cirebon',
    'Karawang',
    'Indramayu',
    'Garut',
    'Cianjur',
    'Tasikmalaya',
    'Subang',
    'Bekasi',
    'Ciamis',
    'Kuningan',
    'Sumedang',
    'Pangandaran',
    'Purwakarta',
    'Majalengka',
    'Bandung Barat',
  ];
  const order = [...priority.map((k) => 'Kab. ' + k), ...names.filter((k) => k.startsWith('Kota'))];
  function tag(text, kind) {
    const el = document.createElement('span');
    el.className = kind;
    el.textContent = text;
    host.append(el);
    return el;
  }
  const waterName = tag(lake.name, 'waterName');
  const entries = order.map((k, rank) => ({
    k,
    rank,
    anchor: point(k),
    text: tag(k.replace('Kab. ', ''), 'place'),
    pin: tag(k, 'placePin'),
  }));
  let dirty = true;
  const measure = () => {
    dirty = true;
  };

  function widths() {
    for (const entry of entries) {
      entry.half = entry.text.offsetWidth / 2;
      entry.pinHalf = entry.pin.offsetWidth / 2;
    }
    lake.half = waterName.offsetWidth / 2;
    dirty = false;
  }
  function obstacles() {
    const box = host.getBoundingClientRect(),
      rects = [];
    for (const el of controls) {
      if (el.hidden) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      rects.push([
        r.left - box.left - 4,
        r.top - box.top - 4,
        r.right - box.left + 4,
        r.bottom - box.top + 4,
      ]);
    }
    return rects;
  }
  const leaving = new WeakMap();
  function place(el, x, y, show, now) {
    if (!show && el.classList.contains('shown')) leaving.set(el, now + timings.fast);
    if (show || leaving.get(el) > now) {
      el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) translate(-50%,-50%)`;
    }
    el.classList.toggle('shown', show);
  }
  function draw({ w, h, cy, screen, scale, zoom, opacity }) {
    if (dirty) widths();
    const compact = w < 560,
      rects = obstacles(),
      now = performance.now();
    const blocked = (x, y, half, height) =>
      x - half < 3 ||
      x + half > w - 3 ||
      y < height ||
      y > h - height ||
      rects.some(
        ([l, t, r, b]) => x + half >= l && x - half <= r && y + height >= t && y - height <= b
      );
    let count = 0;
    for (const { k, anchor, pin, pinHalf } of entries) {
      if (k !== state.selected) {
        pin.classList.remove('shown');
        continue;
      }
      const [x, y] = screen(anchor);
      const city = k.startsWith('Kota');
      const { left, top, right, bottom } = byName[k].bounds;
      const [x1, y1] = screen([left, top]),
        [x2, y2] = screen([right, bottom]);

      const ceiling = handset.split() ? 72 : 22;
      const rise = city ? Math.min(h * 0.22, y - y1) : 0;
      const py = y - Math.min(cy - ceiling, 25 + Math.min(5, Math.max(0, (w - 520) / 16)) + rise);
      const show = !blocked(x, py, pinHalf, 19);
      place(pin, x, py, show, now);
      if (show) rects.push([x - pinHalf - 6, py - 23, x + pinHalf + 6, py + 27]);
      if (city) rects.push([x1 - 2, y1 - 2, x2 + 2, y2 + 2]);
    }
    for (const { k, rank, anchor, text, half } of entries) {
      const [x, y] = screen(anchor);
      const threshold =
        rank >= priority.length ? 1.55 : compact && rank >= 7 ? 1.12 + (rank - 7) * 0.04 : 1;
      const show = k !== state.selected && zoom >= threshold && !blocked(x, y, half + 3, 10);
      if (show) {
        rects.push([x - half - 4, y - 13, x + half + 4, y + 13]);
        count++;
      }
      place(text, x, y, show, now);
    }
    const [x, y] = screen(lake.anchor);
    place(waterName, x, y, scale >= 680 && !blocked(x, y, lake.half + 3, 11), now);
    host.style.opacity = opacity;
    return opacity ? count : 0;
  }
  function onPin(x, y) {
    const pin = host.querySelector('.placePin.shown');
    if (!pin || !$('showNames').checked) return false;
    const box = pin.getBoundingClientRect();
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom + 4;
  }
  return { draw, measure, onPin };
}
