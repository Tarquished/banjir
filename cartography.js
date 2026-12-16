function mapArtwork(shapes, byName) {
  const makeCanvas = (width, height) =>
    Object.assign(document.createElement('canvas'), { width, height });
  const coast = makeCanvas(1890, 1380),
    sea = coast.getContext('2d');
  const shore = new Path2D();
  for (const region of shapes) shore.addPath(region.path);
  sea.translate(945, 690);
  sea.scale(600, 600);
  sea.lineJoin = 'round';
  sea.lineCap = 'round';
  sea.filter = 'blur(0.85px)';
  for (const [radius, color] of [
    [0.096, tint(ink.sea, ink.normal, 0.12)],
    [0.093, tint(ink.sea, ink.surface, 0.2)],
    [0.061, tint(ink.sea, ink.normal, 0.16)],
    [0.058, ink.sea],
    [0.031, tint(ink.sea, ink.normal, 0.22)],
    [0.028, ink.sea],
    [0.01, tint(ink.sea, ink.normal, 0.25)],
    [0.007, ink.surface],
  ]) {
    sea.strokeStyle = color;
    sea.lineWidth = 2 * radius;
    sea.stroke(shore);
  }

  const relief = makeCanvas(1890, 1380),
    pen = relief.getContext('2d');
  pen.translate(945, 690);
  pen.scale(600, 600);
  pen.clip(shore, 'evenodd');
  const contour = new Path2D(),
    cols = 236,
    rows = 173,
    step = 0.0135;
  const field = Array.from({ length: rows + 1 }, (_, j) =>
    Float32Array.from({ length: cols + 1 }, (_, i) => {
      const x = i * step,
        y = j * step;
      const u = x + 0.055 * Math.sin(12 * y + 2 * x) + 0.015 * Math.sin(31 * x - 23 * y);
      const v = y + 0.044 * Math.cos(15 * x - 3 * y) + 0.013 * Math.sin(21 * x + 31 * y);
      return (
        1.1 * Math.sin(8 * u + 4 * v) +
        1.45 * Math.cos(12 * v - 4 * u) +
        0.49 * Math.sin(16 * u - 11 * v) +
        0.26 * Math.cos(28 * v + 19 * u)
      );
    })
  );
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = field[j][i],
        b = field[j][i + 1],
        c = field[j + 1][i + 1],
        d = field[j + 1][i];
      const x = i * step - 1.575,
        y = j * step - 1.15;
      const max = Math.max(a, b, c, d);
      for (let h = Math.ceil(Math.min(a, b, c, d) / 0.435) * 0.435; h < max; h += 0.435) {
        const hits = [];
        if (a > h !== b > h) hits.push([x + (step * (h - a)) / (b - a), y]);
        if (b > h !== c > h) hits.push([x + step, y + (step * (h - b)) / (c - b)]);
        if (c > h !== d > h) hits.push([x + (step * (h - d)) / (c - d), y + step]);
        if (d > h !== a > h) hits.push([x, y + (step * (h - a)) / (d - a)]);
        if (hits.length === 4 && (a + b + c + d) / 4 > h !== a > h) hits.push(hits.shift());
        for (let n = 0; n < hits.length; n += 2) {
          contour.moveTo(...hits[n]);
          contour.lineTo(...hits[n + 1]);
        }
      }
    }
  pen.lineCap = 'round';
  pen.lineWidth = 0.00165;
  pen.strokeStyle = ink.surface;
  pen.stroke(contour);
  function texture(ctx, z) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.11, 0.069 + 0.016 * (z - 1));
    ctx.drawImage(relief, -1.575, -1.15, 3.15, 2.3);
    ctx.restore();
  }
  const button = $('overview'),
    locator = button.querySelector('canvas').getContext('2d');
  const base = makeCanvas(264, 164),
    bg = base.getContext('2d');
  function locatorSpace(c) {
    c.setTransform(83, 0, 0, 83, 132, 82);
  }
  locatorSpace(bg);
  bg.lineJoin = 'round';
  for (const s of shapes) {
    bg.fillStyle = tint(ink.sea, ink.normal, 0.4);
    bg.strokeStyle = ink.surface;
    bg.lineWidth = 0.009;
    bg.fill(s.path, 'evenodd');
    bg.stroke(s.path);
  }
  function overview(view, scale, w, h, cx, cy) {
    const show = view.z > 1.22 && w >= 345 && h >= 288;
    if (button.hidden === show) button.hidden = !show;
    if (!show) return;
    const c = locator;
    c.resetTransform();
    c.clearRect(0, 0, 264, 164);
    c.drawImage(base, 0, 0);
    locatorSpace(c);
    const selected = byName[state.selected];
    if (selected) {
      c.fillStyle = ink.accent;
      c.fill(selected.path, 'evenodd');
    }
    const x = view.x - cx / scale,
      y = view.y - cy / scale;
    c.strokeStyle = ink.ink;
    c.lineWidth = 0.019;
    c.fillStyle = ink.surface + '42';
    c.beginPath();
    c.roundRect(x, y, w / scale, h / scale, 0.035);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(view.x, view.y - 0.07);
    c.lineTo(view.x + 0.06, view.y);
    c.lineTo(view.x, view.y + 0.07);
    c.lineTo(view.x - 0.06, view.y);
    c.closePath();
    c.fillStyle = ink.ink;
    c.fill();
    c.lineWidth = 0.022;
    c.strokeStyle = ink.surface;
    c.stroke();
  }
  button.onclick = () => selectRegion(null);
  function water(ctx, z) {
    if (z >= 3.8) return;
    ctx.save();
    ctx.globalAlpha = 0.89 * Math.min(1, (3.8 - z) / 1.55);
    ctx.drawImage(coast, -1.575, -1.15, 3.15, 2.3);
    ctx.restore();
  }
  return { overview, water, texture };
}
