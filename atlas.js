const atlas = (() => {
  const family = getComputedStyle(document.documentElement).getPropertyValue('--sans').trim();
  const surface = $('surface'),
    ctx = surface.getContext('2d'),
    water = $('water'),
    bg = water.getContext('2d');
  const anchors = {
    'Kab. Bekasi': [107.126, -6.16],
    'Kab. Bogor': [106.942, -6.532],
    'Kab. Karawang': [107.405, -6.265],
    'Kab. Bandung': [107.605, -7.129],
    'Kab. Bandung Barat': [107.365, -6.84],
    'Kab. Garut': [107.79, -7.37],
    'Kab. Sukabumi': [106.71, -7.107],
    'Kab. Cianjur': [107.145, -7.21],
    'Kab. Cirebon': [108.48, -6.687],
    'Kab. Indramayu': [108.153, -6.435],
    'Kab. Tasikmalaya': [108.115, -7.555],
    'Kab. Pangandaran': [108.48, -7.66],
    'Kab. Ciamis': [108.458, -7.238],
    'Kota Cimahi': [107.543, -6.886],
    'Kab. Kuningan': [108.55, -7.03],
    'Kab. Sumedang': [107.982, -6.814],
    'Kab. Majalengka': [108.208, -6.83],
  };
  function project([lon, lat]) {
    return [(lon - 107.61) * 0.993, -lat - 6.87];
  }
  const point = (k) => project(anchors[k] || [G.kabs[k].lon, G.kabs[k].lat]);
  const rings = (f) =>
    (f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat()).map(
      (r) => r.map(project)
    );
  function shape(rings) {
    const path = new Path2D();
    for (const ring of rings) {
      ring.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
      path.closePath();
    }
    return path;
  }
  const shapes = G.geo.jabar.features.map((f) => {
    const poly = rings(f),
      pts = poly.flat(),
      xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    const left = Math.min(...xs),
      top = Math.min(...ys),
      right = Math.max(...xs),
      bottom = Math.max(...ys);
    const length = Math.max(right - left, bottom - top);
    const outline = poly
      .map(
        (r) =>
          'M' +
          r
            .map(
              ([x, y]) =>
                Math.round(((x - left) / length) * 100) +
                ',' +
                Math.round(((y - top) / length) * 100)
            )
            .join('L') +
          'Z'
      )
      .join('');
    const traces = poly.map((ring) => {
      let length = 0;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length];
        length += Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      return { path: shape([ring]), length };
    });
    return {
      k: f.properties.kab,
      path: shape(poly),
      outline,
      traces,
      bounds: { left, top, right, bottom },
    };
  });
  const byName = Object.fromEntries(shapes.map((s) => [s.k, s]));
  const art = mapArtwork(shapes, byName);

  function flightDuration(travel, zoomDelta) {
    return Math.min(1450, 690 + 245 * zoomDelta + 174 * travel);
  }
  const pinned = new Map();
  let emphasis = null,
    changedAt = 0,
    lit = 0,
    strokeProgress = 1,
    dimStart = 0,
    liveFocus = false;
  const reservoir = G.geo.lake.features[0].properties.shapeName;
  const labels = mapLabels(byName, point, { name: reservoir, anchor: project([107.29, -6.73]) });
  let labelCount = 0;
  const unit = (t) => Math.max(0, Math.min(1, t));
  const soften = (t) => {
    t = unit(t);
    return t * t * (3 - 2 * t);
  };
  function flightEase(time) {
    const t = time + 0.15 * time * (1 - time);
    return t * t * t * (t * (6 * t - 15) + 10);
  }
  function updateEmphasis(now) {
    if (emphasis !== state.selected) {
      changedAt = now;
      dimStart = lit;
      emphasis = state.selected;
    }
    const age = Math.max(0, now - changedAt);
    const fade = soften(age / timings.medium);
    lit = dimStart + ((emphasis ? 1 : 0) - dimStart) * fade;
    strokeProgress = emphasis ? soften(age / timings.outline) : 1;
    liveFocus = fade < 1 || strokeProgress < 1;
  }
  function drawBoundary(s) {
    ctx.save();
    ctx.strokeStyle = ink.ink;
    ctx.lineCap = 'round';
    for (const piece of s.traces) {
      if (piece.length <= 0) continue;
      if (strokeProgress < 1) {
        ctx.setLineDash([piece.length * strokeProgress, piece.length * 1.01]);
      }
      ctx.stroke(piece.path);
    }
    ctx.restore();
  }
  const lake = shape(G.geo.lake.features.flatMap(rings));
  function drawLake(ctx) {
    ctx.save();
    ctx.strokeStyle = ink.surface;
    ctx.lineWidth = 1.9 / scale;
    ctx.stroke(lake);
    ctx.fillStyle = '#80d0d4';
    ctx.fill(lake);
    ctx.clip(lake);
    ctx.strokeStyle = '#287888a6';
    ctx.lineWidth = 1.35 / scale;
    ctx.stroke(lake);
    if (scale > 430) {
      ctx.strokeStyle = '#e8ffffbf';
      ctx.lineWidth = 1.15 / scale;
      ctx.beginPath();
      for (const [lon, lat] of [
        [107.28, -6.72],
        [107.3, -6.75],
        [107.319, -6.737],
        [107.294, -6.774],
        [107.347, -6.708],
      ]) {
        const [x, y] = project([lon, lat]);
        const r = Math.min(0.005, 5 / scale);
        ctx.moveTo(x - r * 2, y);
        for (let j = -2; j < 2; j++)
          ctx.quadraticCurveTo(
            x + (j + 0.5) * r,
            y + (j % 2 ? 0.52 : -0.52) * r,
            x + (j + 1) * r,
            y
          );
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  const adjacent = shape(G.geo.context.features.flatMap(rings));
  const drawEvents = markerLayer(G.events, project);
  const drawStations = markerLayer(G.stations, project, true);
  const view = { x: 0, y: 0, z: 1 };
  let w, h, dpr, scale, cx, cy, frame, camera, change, hover, drag, featured;
  function miniature(k) {
    const color = `rgb(${byName[k].to})`;
    return `<svg class="mini" viewBox="-3 -3 106 106" aria-hidden="true"><path d="${byName[k].outline}" fill="${color}" stroke="${color}" stroke-width="1" fill-rule="evenodd"/></svg>`;
  }
  function sea(width, height) {
    const seaWash = bg.createLinearGradient(0, 0, width * 0.35, height);
    seaWash.addColorStop(0, ink.sea);
    seaWash.addColorStop(0.4, tint(ink.sea, ink.surface, 0.26));
    seaWash.addColorStop(1, ink.sea);
    bg.fillStyle = seaWash;
    bg.fillRect(0, 0, width, height);
  }
  function grid() {
    const interval = view.z > 3 ? 0.25 : view.z > 1.2 ? 0.5 : 1;
    ctx.save();
    ctx.strokeStyle = ink.normal + '17';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    for (let lon = 103; lon <= 112; lon += interval) {
      const [x] = screen(project([lon, -7]));
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let lat = -10; lat <= -4; lat += interval) {
      const [, y] = screen(project([107, lat]));
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
    ctx.restore();
    drawScale();
  }
  const distances = [500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1];
  const distanceBar = $('distanceBar'),
    distanceLabel = $('distanceLabel');
  function drawScale() {
    const pixelsPerKm = scale / 111.2;
    const limit = Math.min(92, Math.max(64, w * 0.16));
    const km = distances.find((d) => d * pixelsPerKm <= limit) ?? 0.1;
    const label = km < 1 ? km * 1000 + ' m' : km + ' km';
    if (distanceLabel.textContent !== label) distanceLabel.textContent = label;
    const width = Math.round(km * pixelsPerKm) + 'px';
    if (distanceBar.style.width !== width) distanceBar.style.width = width;
  }
  const screen = ([x, y]) => [cx + (x - view.x) * scale, cy + (y - view.y) * scale];
  function colors() {
    terrain.invalidate();
    const max = state.history ? highest() : 1;
    for (const s of shapes) {
      s.from = s.color;
      s.to = waitingRisk() ? rgb(ink.line) : colorAt(valid(value(s.k)) ? value(s.k) / max : null);
      if (!s.from) s.from = s.to;
    }
    featured = names.filter((k) => valid(value(k))).sort((a, b) => value(b) - value(a))[0];
  }
  function hatch(ctx, s) {
    ctx.save();
    ctx.clip(s.path, 'evenodd');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = ink.line;
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    for (let x = 0; x < w + h; x += 5) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x - h, h);
    }
    ctx.strokeStyle = ink.sub;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  const layerFade = Object.fromEntries(
    ['showEvents', 'showStations', 'showNames'].map((id) => {
      const alpha = Number($(id).checked);
      return [id, { alpha, from: alpha, to: alpha, start: 0 }];
    })
  );
  function fade(id, now) {
    const v = layerFade[id],
      next = Number($(id).checked);
    if (next !== v.to) {
      v.from = v.alpha;
      v.to = next;
      v.start = now;
    }
    if (v.alpha === v.to) return next;
    const t = Math.min(1, (now - v.start) / timings.fast);
    if (t < 1) schedule();
    return (v.alpha = t === 1 ? next : v.from + (next - v.from) * t * t * (3 - 2 * t));
  }
  function pin() {
    const el = $('callout');
    const k = featured;
    const show =
      k &&
      state.history &&
      !sim &&
      !state.selected &&
      view.z === 1 &&
      !camera &&
      Math.abs(view.x) < 0.01 &&
      Math.abs(view.y) < 0.01 &&
      $('showNames').checked &&
      !$('showEvents').checked &&
      !$('showStations').checked &&
      w >= 600 &&
      h >= 390;
    el.hidden = !show;
    if (!show) return;
    const [x, y] = screen(point(k));
    const tx = Math.min(w - 208, cx + scale * 0.54);
    const ty = Math.max(14, cy - scale * 0.97);
    const content = `<b>${k}</b><span>${num(value(k)) + ' kejadian'}</span>`;
    if (el.innerHTML !== content) el.innerHTML = content;
    el.style.left = tx + 'px';
    el.style.top = ty + 'px';
    const endX = tx,
      endY = ty + el.offsetHeight * 0.5;
    if (x > endX - 70 || y > cy || ty + el.offsetHeight > cy - scale * 0.59) {
      el.hidden = true;
      return;
    }
    const py = y - 13;
    ctx.beginPath();
    ctx.moveTo(x, py);
    ctx.lineTo(x + (endX - x) * 0.68, endY);
    ctx.lineTo(endX, endY);
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = ink.surface + 'bf';
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = ink.sub;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, py - 5);
    ctx.lineTo(x + 5, py);
    ctx.lineTo(x, py + 5);
    ctx.lineTo(x - 5, py);
    ctx.closePath();
    ctx.fillStyle = ink.surface;
    ctx.fill();
    ctx.stroke();
  }
  $('callout').onclick = () => selectRegion(featured);
  function drawLand(ctx, t, small) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    art.water(ctx, view.z);

    const mask = ctx.createLinearGradient(-1.65, 0, 1.48, 0);
    const land = ink.land;
    for (const [i, alpha] of [
      [0, '00'],
      [0.085, 'ff'],
      [0.946, 'ff'],
      [1, '00'],
    ])
      mask.addColorStop(i, land + alpha);
    ctx.fillStyle = mask;
    ctx.fill(adjacent, 'evenodd');
    for (const s of shapes) {
      s.color = t === 1 ? s.to : mix(s.from, s.to, t);
      ctx.fillStyle = 'rgb(' + s.color + ')';
      ctx.fill(s.path, 'evenodd');
      if (!waitingRisk() && !state.history && !valid(value(s.k))) hatch(ctx, s);
      if (lit > 0.001 && s.k !== state.selected && s.k !== hover) {
        ctx.fillStyle = 'rgba(' + rgb(ink.surface) + ',' + 0.33 * lit + ')';
        ctx.fill(s.path, 'evenodd');
      }
    }
    art.texture(ctx, view.z);
    ctx.strokeStyle = ink.surface + 'ed';
    ctx.lineWidth = (small ? 1.05 : 1.45) / scale;
    for (const s of shapes) ctx.stroke(s.path);
    drawLake(ctx);
  }
  const terrain = mapRaster(
    { left: -1.67, right: 1.58, top: -1.15, bottom: 1.15 },
    (pen, area) => {
      pen.translate(-area.left, -area.top);
      pen.scale(area.scale, area.scale);
      drawLand(pen, 1, w <= 600 || handset.split());
    },
    2200000
  );
  function paint(t) {
    if (!w || !h) return;
    const split = handset.split(),
      small = w <= 600 || split;
    const { top, bottom } = handset.insets(h, layout?.focus);

    const compact = split ? 1 : soften((664 - w) / 64);
    const inset = split ? 0 : 44 * compact;
    cx = (w - inset) * 0.49;
    cy = (h + top - bottom) * 0.5;
    scale =
      Math.max(1, Math.min((w - inset) / (2.94 - 0.16 * compact), (h - top - bottom) / 1.98)) *
      view.z;
    updateEmphasis(performance.now());
    ctx.clearRect(0, 0, w, h);
    grid();
    const viewport = {
      x: cx - view.x * scale,
      y: cy - view.y * scale,
      w,
      h,
      scale,
      dpr,
      moving: !!(camera || layout || pinch),
    };
    const large = w * h * dpr * dpr > 1800000;
    const useCache =
      !large &&
      !layout &&
      t === 1 &&
      (lit === 0 || (lit === 1 && !hover)) &&
      (state.history || waitingRisk() || shapes.every((s) => valid(value(s.k))));
    if (useCache) terrain.paint(ctx, viewport, [state.selected, lit, small].join('/'));
    else if (large && !layout) terrain.reset();
    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(scale, scale);
    if (!useCache) drawLand(ctx, t, small);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const k of new Set([state.selected, hover])) {
      if (!k) continue;
      if (k === hover && k !== state.selected && !sim) {
        ctx.fillStyle = ink.surface + '24';
        ctx.fill(byName[k].path, 'evenodd');
      }
      if (k === state.selected) {
        ctx.strokeStyle = 'rgba(' + rgb(ink.ink) + ',' + 0.15 * lit + ')';
        ctx.lineWidth = (small ? 6.5 : 8) / scale;
        ctx.stroke(byName[k].path);
      }
      ctx.lineWidth = (small ? 3.4 : 4.4) / scale;
      ctx.strokeStyle = ink.surface + 'eb';
      ctx.stroke(byName[k].path);
      ctx.lineWidth = (small ? 1.45 : 1.95) / scale;
      if (k === state.selected) drawBoundary(byName[k]);
      else {
        ctx.strokeStyle = ink.normal;
        ctx.stroke(byName[k].path);
      }
    }
    ctx.restore();
    art.overview(view, scale, w, h, cx, cy);
    if (view.z < 1.18 && w > 575) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - (view.z - 1) / 0.18);
      ctx.fillStyle = ink.normal;
      ctx.font = 'italic 400 15px ' + family;
      ctx.textAlign = 'center';
      ctx.fillText('Laut Jawa', cx + scale * 0.24, cy - 0.895 * scale);
      ctx.fillText('Samudra Hindia', cx - 0.18 * scale, cy + 0.965 * scale);
      ctx.fillStyle = ink.sub;
      ctx.font = '600 13px ' + family;
      for (const [label, x, y] of [
        ['Banten', 106.25, -6.66],
        ['Jawa Tengah', 108.91, -7.26],
      ]) {
        const [a, b] = screen(project([x, y]));
        if (a > 38 && a < w - 83) ctx.fillText(label, a, b);
      }
      ctx.restore();
    }
    const now = performance.now();
    const year = state.history && state.year >= 0 ? years[state.year] : null;
    drawEvents(ctx, viewport, fade('showEvents', now), year);
    drawStations(ctx, viewport, fade('showStations', now));
    labelCount = labels.draw({
      w,
      h,
      cy,
      screen,
      scale,
      zoom: view.z,
      opacity: fade('showNames', now),
    });
    pin();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function routeBetween(from, to) {
    const dx = to.x - from.x,
      dy = to.y - from.y,
      d = Math.hypot(dx, dy);
    const a = 2.05 / from.z,
      b = 2.05 / to.z,
      q = 2 * d;
    if (d < 1e-6)
      return (t) => ({
        x: from.x + dx * t,
        y: from.y + dy * t,
        z: from.z * Math.pow(to.z / from.z, t),
      });
    const r0 = -Math.asinh((b * b - a * a + q * q) / (2 * a * q));
    const r1 = -Math.asinh((b * b - a * a - q * q) / (2 * b * q));
    const initial = Math.cosh(r0);
    return (t) => {
      const r = r0 + (r1 - r0) * t,
        weight = Math.cosh(r);
      const part = (a * Math.sinh(r - r0)) / (q * weight);
      return {
        x: from.x + dx * part,
        y: from.y + dy * part,
        z: Math.max(1, Math.min(6, (from.z * weight) / initial)),
      };
    };
  }
  function controlPath(a, b) {
    return (t) => {
      const z = a.z * Math.pow(b.z / a.z, t);
      const u = Math.abs(b.z - a.z) < 1e-7 ? t : (1 / a.z - 1 / z) / (1 / a.z - 1 / b.z);
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z };
    };
  }
  function tick(now) {
    frame = null;
    if (layout) stepLayout(now);
    if (camera) {
      const c = camera;
      if (c.wait) {
        const rect = mapFrame.getBoundingClientRect();
        c.wait =
          now - c.queued < 1000 &&
          (rect.top < 0 || rect.top > innerHeight * 0.34 || rect.bottom > innerHeight);
      }

      if (!c.wait) {
        const delta = Math.max(0, now - (c.previous ?? now));
        c.previous = now;
        c.elapsed += Math.min(34, delta);
        const time = Math.min(1, c.elapsed / c.duration);
        const phase = c.control ? 1 - (1 - time) ** 3 : flightEase(time);
        Object.assign(view, time === 1 ? c.to : c.path(phase));
        if (time === 1) camera = null;
      }
    }
    const t = !change ? 1 : soften((now - change.start) / change.duration);
    if (t === 1) change = null;
    paint(t);
    if (layout || camera || change || liveFocus) schedule();
  }
  function refresh() {
    colors();
    const duration = pointer !== null ? timings.fast : timings.medium;
    change = { start: performance.now(), duration };
    hideTip();
  }
  function snapshot(current = false) {
    return { ...(current ? view : camera?.to || view) };
  }
  function restore(position) {
    fly(position);
  }
  function tipContent(k) {
    const v = value(k);
    if (waitingRisk()) return `<b>${k}</b>`;
    return `<b>${k}</b><br>${state.history ? num(v) + ' kejadian' : valid(v) ? statusOf(v) + (chanceLabel(v, k) ? ', peluang ' + chanceLabel(v, k) : '') : missingLabel(k)}`;
  }
  function immediate() {
    change = null;
    colors();
    if (hover && !$('tip').hidden) $('tip').innerHTML = tipContent(hover);
    paint(1);
  }

  const slot = $('mapSlot'),
    mapFrame = $('mapframe'),
    tools = $('maptools');
  let layout = null;
  function allocate(width, height) {
    const ratio = Math.min(2.25, Math.max(1.5, devicePixelRatio));
    const pixels = Math.round(width * ratio),
      lines = Math.round(height * ratio);
    if (surface.width === pixels && surface.height === lines && dpr === ratio) return;
    dpr = ratio;
    for (const c of [surface, water]) {
      c.width = pixels;
      c.height = lines;
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    sea(width, height);
  }
  function finishLayout() {
    if (!layout) return;
    layout = null;
    slot.classList.remove('moving', 'changingFocus');
    mapFrame.style.removeProperty('inset');
    tools.style.removeProperty('width');
    tools.style.removeProperty('translate');
    mapFrame.style.removeProperty('--curve');
    slot.style.removeProperty('--focus');
    for (const c of [surface, water]) {
      c.style.removeProperty('width');
      c.style.removeProperty('height');
    }
  }
  function resize() {
    finishLayout();
    if (!slot.clientWidth || !slot.clientHeight) return;
    w = slot.clientWidth;
    h = slot.clientHeight;
    allocate(w, h);
    labels.measure();
    paint(change ? soften((performance.now() - change.start) / change.duration) : 1);
  }
  function stepLayout(now) {
    const { from, to, bar, goal, duration, start, focused, initial } = layout;
    const progress = unit((now - start) / duration);
    if (progress === 1) {
      resize();
      return;
    }

    const t = 1 - flightEase(progress);
    const mix = (a, b) => b + (a - b) * t;
    w = mix(from.width, to.width);
    h = mix(from.height, to.height);
    const offsets = [
      from.top - to.top,
      to.right - from.right,
      to.bottom - from.bottom,
      from.left - to.left,
    ];
    mapFrame.style.inset = offsets.map((v) => (v * t).toFixed(2) + 'px').join(' ');
    layout.focus = mix(initial, +focused);
    slot.style.setProperty('--focus', layout.focus.toFixed(4));
    if (initial !== +focused) {
      const arc = Math.sin(Math.PI * layout.focus);
      mapFrame.style.setProperty('--curve', (26 * arc).toFixed(2) + 'px');
    }
    if (!bar.width || !goal.width) return;

    const width = mix(bar.width, goal.width);
    const dx =
      (bar.left - goal.left) * t + (focused && !handset.split() ? (width - goal.width) / 2 : 0);
    const dy = (bar.top - goal.top) * t;
    tools.style.width = width.toFixed(2) + 'px';
    tools.style.translate = dx.toFixed(2) + 'px ' + dy.toFixed(2) + 'px';
  }
  function fitLayout(from, duration, bar, wasFocused) {
    const initial = layout?.focus ?? Number(wasFocused);
    finishLayout();
    const to = slot.getBoundingClientRect(),
      goal = tools.getBoundingClientRect();
    if (!to.width || !to.height) return;
    if (
      !from.width ||
      !from.height ||
      Math.abs(from.top - to.top) > innerHeight * 0.65 ||
      ['left', 'top', 'width', 'height'].every((k) => Math.abs(from[k] - to[k]) < 1)
    ) {
      resize();
      return;
    }
    const focused = $('peta').classList.contains('wide');
    layout = { from, to, bar, goal, duration, initial, focused, start: performance.now() };
    const width = Math.ceil(Math.max(from.width, to.width));
    const height = Math.ceil(Math.max(from.height, to.height));
    slot.classList.add('moving');
    slot.classList.toggle('changingFocus', initial !== Number(focused));
    for (const c of [surface, water]) {
      c.style.width = width + 'px';
      c.style.height = height + 'px';
    }
    allocate(width, height);
    stepLayout(layout.start);
    paint(change ? 0 : 1);
    schedule();
  }
  function fly(to, control = false, wait = false) {
    const from = { ...view },
      end = { ...to };
    const travel = Math.hypot(from.x - end.x, from.y - end.y) * Math.min(from.z, end.z);
    const zoomDelta = Math.abs(Math.log(end.z / from.z));
    const duration = control ? timings.medium : flightDuration(travel, zoomDelta);
    if (
      camera &&
      camera.control === control &&
      ['x', 'y', 'z'].every((k) => camera.to[k] === end[k])
    )
      return;
    if (travel + zoomDelta < 1e-6) {
      camera = null;
      Object.assign(view, end);
    } else {
      const path = control ? controlPath(from, end) : routeBetween(from, end);
      const queued = performance.now();
      const previous = control && camera?.control ? camera.previous : control ? queued : null;
      camera = { to: end, control, wait, elapsed: 0, previous, queued, duration, path };
    }
    hideTip();
  }
  function focus(k) {
    if (!k) return fly({ x: 0, y: 0, z: 1 }, false, narrow());
    const [x, y] = point(k);
    const z = k === cimahi ? 5.4 : k.startsWith('Kota') ? 4.25 : 1.9;

    if (emphasis === k && !camera) {
      changedAt = performance.now();
      dimStart = lit;
    }
    fly({ x, y, z }, false, narrow());
  }
  function zoom(by) {
    const base = camera?.control ? camera.to : view;
    const z = Math.min(6, Math.max(1, base.z * by));
    fly(z === 1 ? { x: 0, y: 0, z } : { ...base, z }, true);
  }
  function pan(x, y) {
    camera = null;
    view.x = Math.min(1.2, Math.max(-1.2, view.x - x / scale));
    view.y = Math.min(0.95, Math.max(-0.95, view.y - y / scale));
    schedule();
  }
  function at(e) {
    if (state.selected && labels.onPin(e.clientX, e.clientY)) return state.selected;
    const box = surface.getBoundingClientRect();
    const x = (e.clientX - box.left - cx) / scale + view.x,
      y = (e.clientY - box.top - cy) / scale + view.y;
    if (ctx.isPointInPath(lake, x * dpr, y * dpr)) return lake;
    return shapes.findLast((s) => ctx.isPointInPath(s.path, x * dpr, y * dpr, 'evenodd'))?.k;
  }
  function preview(k) {
    if (camera || drag || hover === k) return;
    hover = k;
    $('tip').hidden = true;
    schedule();
  }
  let clearWaterHint;
  function hideTip() {
    clearTimeout(clearWaterHint);
    hover = null;
    $('tip').hidden = true;
    schedule();
  }
  function showTip(e, target) {
    const tip = $('tip'),
      water = target === lake;
    const k = water ? null : target;
    if (water || k !== hover || (tip.hidden && k) || (!target && !tip.hidden)) {
      hover = k;
      tip.hidden = !target;
      if (target) tip.innerHTML = water ? `<b>${reservoir}</b>Area perairan` : tipContent(k);
      schedule();
    }
    if (!target) return;
    const { x, y } = local(e);
    tip.style.left = Math.max(6, Math.min(x + 14, w - tip.offsetWidth - 5)) + 'px';
    tip.style.top =
      Math.max(6, Math.min(h - tip.offsetHeight - 5, y - tip.offsetHeight - 7)) + 'px';
  }
  const local = (e) => {
    const r = surface.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const limit = (x, y, z) => ({
    x: Math.max(-1.2, Math.min(1.2, x)),
    y: Math.max(-0.95, Math.min(0.95, y)),
    z,
  });
  let pinch = null;
  function fingers() {
    const [a, b] = pinned.values();
    return {
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    };
  }

  function reserveMapGesture(e) {
    if (e.cancelable) e.preventDefault();
  }
  for (const type of ['touchmove', 'gesturestart', 'gesturechange']) {
    surface.addEventListener(type, reserveMapGesture, { passive: false });
  }
  surface.onpointerdown = (e) => {
    if (e.button !== 0 || pinned.size >= 2) return;
    hideTip();
    surface.setPointerCapture(e.pointerId);
    const p = local(e);
    pinned.set(e.pointerId, p);
    if (pinned.size === 2) {
      const a = fingers();
      drag = null;
      camera = null;
      pinch = {
        ...a,
        z: view.z,
        scale,
        x: view.x + (a.x - cx) / scale,
        y: view.y + (a.y - cy) / scale,
      };
    } else {
      drag = { ...p, id: e.pointerId, at: e.timeStamp, vx: 0, vy: 0, region: at(e) };
    }
  };
  surface.onpointermove = (e) => {
    if (pinned.has(e.pointerId)) {
      const p = local(e);
      pinned.set(e.pointerId, p);
      if (pinch && pinned.size === 2) {
        const a = fingers(),
          z = Math.min(6, Math.max(1, (pinch.z * a.distance) / pinch.distance));
        const unit = (pinch.scale * z) / pinch.z;
        Object.assign(
          view,
          z === 1
            ? { x: 0, y: 0, z }
            : limit(pinch.x - (a.x - cx) / unit, pinch.y - (a.y - cy) / unit, z)
        );
        schedule();
        return;
      }
      if (!drag || drag.id !== e.pointerId) return;
      const dx = p.x - drag.x,
        dy = p.y - drag.y,
        dt = Math.max(7, e.timeStamp - drag.at);
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag = {
        ...p,
        id: e.pointerId,
        moved: true,
        at: e.timeStamp,
        vx: drag.vx * 0.48 + (0.52 * dx) / dt,
        vy: drag.vy * 0.48 + (0.52 * dy) / dt,
      };
      surface.style.cursor = 'grabbing';
      pan(dx, dy);
      return;
    }
    if (e.pointerType !== 'mouse' || camera || drag || layout) return;
    const target = at(e);
    surface.style.cursor = target ? 'pointer' : 'grab';
    showTip(e, target);
  };
  function release(e, cancel = false) {
    if (!pinned.has(e.pointerId)) return;

    const end = local(e);
    const tap =
      drag && !drag.moved && !pinch && !cancel && Math.hypot(end.x - drag.x, end.y - drag.y) < 6;
    const hit = tap ? drag.region : null;
    pinned.delete(e.pointerId);
    if (drag?.moved && !cancel && e.timeStamp - drag.at < 75) {
      const momentum = Math.min(82, 104 / Math.max(0.001, Math.hypot(drag.vx, drag.vy)));
      fly(
        limit(view.x - (drag.vx * momentum) / scale, view.y - (drag.vy * momentum) / scale, view.z),
        true
      );
    }
    drag = null;
    pinch = null;
    if (pinned.size === 1) {
      const [id, p] = pinned.entries().next().value;
      drag = { ...p, id, moved: true, at: e.timeStamp, vx: 0, vy: 0 };
    }
    surface.style.cursor = 'grab';
    hideTip();
    if (hit === lake) {
      showTip(e, lake);
      clearWaterHint = setTimeout(hideTip, 2400);
    } else if (hit) selectRegion(hit);
  }
  surface.onpointerup = (e) => release(e);
  surface.onpointercancel = surface.onlostpointercapture = (e) => release(e, true);
  surface.onpointerleave = (e) => {
    if (e.pointerType === 'mouse') hideTip();
  };
  surface.onwheel = (e) => {
    if (narrow() || e.ctrlKey || !e.deltaY) return;
    e.preventDefault();
    const p = local(e),
      change = Math.max(-0.32, Math.min(0.32, -e.deltaY * (e.deltaMode ? 16 : 1) * 0.002));
    const base = camera?.control ? camera.to : view;
    const z = Math.min(6, Math.max(1, base.z * Math.exp(change)));
    const delta = ((1 / base.z - 1 / z) * view.z) / scale;
    fly(
      z === 1
        ? { x: 0, y: 0, z }
        : limit(base.x + (p.x - cx) * delta, base.y + (p.y - cy) * delta, z),
      true
    );
  };

  surface.onkeydown = (e) => {
    const d = { ArrowUp: [0, 40], ArrowDown: [0, -40], ArrowLeft: [40, 0], ArrowRight: [-40, 0] }[
      e.key
    ];
    if (d) {
      e.preventDefault();
      pan(...d);
    }
    if (e.key === '+') zoom(1.3);
    if (e.key === '-') zoom(1 / 1.3);
  };
  $('plus').onclick = () => zoom(1.35);
  $('minus').onclick = () => zoom(1 / 1.35);
  $('home').onclick = () => selectRegion(null);
  new ResizeObserver(() => {
    if (
      layout &&
      slot.clientWidth === Math.round(layout.to.width) &&
      slot.clientHeight === Math.round(layout.to.height)
    )
      return;
    resize();
  }).observe(slot);
  document.fonts.addEventListener('loadingdone', () => {
    labels.measure();
    schedule();
  });
  colors();
  resize();
  const effects = () => ({
    focus: emphasis,
    shade: lit,
    outline: strokeProgress,
    labels: labelCount,
    layers: Object.fromEntries(Object.entries(layerFade).map(([id, v]) => [id, v.alpha])),
  });
  return {
    effects,
    refresh,
    preview,
    focus,
    schedule,
    resize,
    fitLayout,
    miniature,
    immediate,
    snapshot,
    restore,
  };
})();
