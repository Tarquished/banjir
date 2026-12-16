function mapRaster(bounds, draw, budget = 1500000) {
  let canvas, cache;
  function reset() {
    if (canvas) canvas.width = canvas.height = 1;
    canvas = cache = null;
  }

  function rebuild(viewport, key) {
    const { x, y, w, h, scale, dpr } = viewport;
    const gap = Math.min(128, Math.ceil(Math.max(w, h) * 0.24));
    const minX = bounds.left * scale - 8;
    const minY = bounds.top * scale - 8;
    const maxX = bounds.right * scale + 8;
    const maxY = bounds.bottom * scale + 8;
    const width = Math.min(w + gap * 2, maxX - minX);
    const height = Math.min(h + gap * 2, maxY - minY);
    const left = Math.max(minX, Math.min(-x - gap, maxX - width));
    const top = Math.max(minY, Math.min(-y - gap, maxY - height));
    const ratio = Math.min(
      dpr,
      Math.sqrt(budget / (width * height)),
      3072 / Math.max(width, height)
    );
    const pixels = Math.ceil(width * ratio);
    const lines = Math.ceil(height * ratio);
    canvas ??= document.createElement('canvas');
    if (canvas.width !== pixels) canvas.width = pixels;
    if (canvas.height !== lines) canvas.height = lines;
    const pen = canvas.getContext('2d');
    if (!pen) {
      reset();
      return false;
    }
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, pixels / ratio, lines / ratio);
    const originX = Math.round((x + left) * dpr) / dpr - x;
    const originY = Math.round((y + top) * dpr) / dpr - y;
    pen.save();
    draw(pen, { left: originX, top: originY, scale, width, height }, key);
    pen.restore();
    cache = {
      key,
      dpr,
      scale,
      left: originX,
      top: originY,
      width: pixels / ratio,
      height: lines / ratio,
      minX: left <= minX + 0.01 ? -Infinity : originX,
      minY: top <= minY + 0.01 ? -Infinity : originY,
      maxX: left + width >= maxX - 0.01 ? Infinity : originX + width,
      maxY: top + height >= maxY - 0.01 ? Infinity : originY + height,
    };
    return true;
  }

  function paint(ctx, viewport, key, opacity = 1) {
    if (opacity === 0) {
      if (cache) reset();
      return;
    }
    const { x, y, scale, w, h, dpr, moving } = viewport;
    const zoom = cache ? scale / cache.scale : 1;
    const reusable =
      cache &&
      cache.key === key &&
      cache.dpr === dpr &&
      (zoom === 1 || (moving && zoom >= 0.8 && zoom <= 1.25)) &&
      x + cache.minX * zoom <= 0 &&
      y + cache.minY * zoom <= 0 &&
      x + cache.maxX * zoom >= w &&
      y + cache.maxY * zoom >= h;
    ctx.save();
    ctx.globalAlpha = opacity;
    if (reusable || rebuild(viewport, key)) {
      const k = scale / cache.scale;
      ctx.drawImage(
        canvas,
        x + cache.left * k,
        y + cache.top * k,
        cache.width * k,
        cache.height * k
      );
    } else {
      draw(ctx, { left: -x, top: -y, scale, width: w, height: h }, key);
    }
    ctx.restore();
  }
  return {
    paint,
    reset,
    invalidate: () => {
      cache = null;
    },
  };
}

function markerLayer(points, project, station = false) {
  const bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  const byYear = new Map();
  const factor = (scale) => Math.max(0.5, Math.min(1, scale / 360));
  const layer = mapRaster(bounds, plot);
  let positions;

  function index() {
    positions = [];
    for (const point of points) {
      const position = project(point);
      positions.push(position);
      bounds.left = Math.min(bounds.left, position[0]);
      bounds.top = Math.min(bounds.top, position[1]);
      bounds.right = Math.max(bounds.right, position[0]);
      bounds.bottom = Math.max(bounds.bottom, position[1]);
      if (station) continue;
      const year = point[2];
      if (!byYear.has(year)) byYear.set(year, []);
      byYear.get(year).push(position);
    }
  }

  function plot(pen, { left, top, scale, width, height }, year) {
    const items = year === null ? positions : byYear.get(year) || [];
    const size = factor(scale);
    const r = (station ? 4.1 : 2.85) * size;
    pen.lineWidth = 0.7 + 0.9 * size;
    pen.strokeStyle = ink.surface;
    pen.fillStyle = station ? ink.ink : ink.alert;
    const paths = [];
    const batchSize = 32;
    let path,
      count = 0;
    for (const point of items) {
      const x = point[0] * scale - left;
      const y = point[1] * scale - top;
      if (x < -6 || x > width + 6 || y < -6 || y > height + 6) continue;
      if (count++ % batchSize === 0) {
        path = new Path2D();
        paths.push(path);
      }
      path.moveTo(x, y - r);
      if (station) {
        path.lineTo(x + r, y + r * 0.8);
        path.lineTo(x - r, y + r * 0.8);
      } else {
        path.lineTo(x + r, y);
        path.lineTo(x, y + r);
        path.lineTo(x - r, y);
      }
      path.closePath();
    }
    for (const part of paths) pen.stroke(part);
    for (const part of paths) pen.fill(part);
  }

  return (ctx, viewport, opacity, year = null) => {
    if (opacity && !positions) index();
    layer.paint(ctx, viewport, year, opacity * (0.65 + 0.35 * factor(viewport.scale)));
  };
}
