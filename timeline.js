let interval = null,
  spanDays = handset.mobile() ? 7 : 33,
  firstDay = 33 - spanDays;
let stripData = [],
  plotKey = '',
  pointer = null;
const riskColor = p =>
  !valid(p)
    ? 'transparent'
    : p >= config.siaga
      ? ink.alert
      : p >= config.waspada
        ? ink.warning
        : ink.normal;
const shortDay = iso => fmtDate(iso, true).replace(/ \d{4}$/, '');
const asRain = r => (valid(r) ? num(r, 1) + ' mm' : 'Tanpa data');
const timeIndex = () => (state.history ? state.year : state.day);
const lastIndex = () => (state.history ? years.length - 1 : state.dates.length - 1);
function stop() {
  if (!interval && $('play').firstElementChild) return;
  clearInterval(interval);
  interval = null;
  $('play').innerHTML = icon('play');
  $('play').ariaLabel = 'Putar garis waktu';
}
function seek(index, playback = false) {
  if (waitingRisk()) return;
  if (!playback) stop();
  if (index === timeIndex()) return;
  if (state.history) state.year = index;
  else state.day = index;
  render();
  transitions.time();
}
$('play').onclick = () => {
  if (interval) {
    stop();
    return;
  }
  $('play').innerHTML = icon('pause');
  $('play').ariaLabel = 'Jeda';
  const step = () => seek((timeIndex() + 1) % (lastIndex() + 1), true);
  interval = setInterval(step, state.history ? 1800 : 1200);
  step();
};
$('previousDate').onclick = () => seek(timeIndex() < 1 ? lastIndex() : timeIndex() - 1);
$('nextDate').onclick = () => seek((timeIndex() + 1) % (lastIndex() + 1));
$('resetTime').onclick = () => seek(state.history ? -1 : config.today);
$('strip').onclick = e => {
  const b = e.target.closest('[data-index],[data-span]');
  if (!b) return;
  if (b.hasAttribute('data-index')) {
    seek(+b.dataset.index);
    b.focus({ preventScroll: true });
  } else {
    stop();
    if (spanDays !== +b.dataset.span) {
      spanDays = +b.dataset.span;
      firstDay = Math.min(lastIndex() + 1 - spanDays, Math.max(0, state.day - 4));
      timeline();
    }

    if (handset.mobile()) $('timeline').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
};
function annual(scope) {
  const regions = scope ? [scope] : names;
  const totals = years.map((_, i) => sum(regions.map(k => G.kabs[k].per_year[i])));
  if (!$('annual')) {
    $('strip').innerHTML =
      '<div id="annual"><div class="key"></div><div class="yearstrip" role="group" aria-label="Kejadian banjir per tahun">' +
      years
        .map(
          (year, i) =>
            `<button data-index="${i}"><strong></strong><i aria-hidden="true"></i><span>${year}</span></button>`
        )
        .join('') +
      '</div></div>';
  }
  $('annual').querySelector('.key').innerHTML =
    `<b>${icon('pin')}${scope || 'Jawa Barat'}</b><span>Kejadian banjir per tahun</span>`;
  $('annual')
    .querySelectorAll('[data-index]')
    .forEach((button, i) => {
      const v = totals[i];
      const newLevel = (v / Math.max(...totals, 1)) * 38 + 'px';
      button.style.setProperty('--level', newLevel);
      button.setAttribute('aria-pressed', i === state.year);
      button.setAttribute('aria-label', years[i] + ', ' + v + ' kejadian');
      button.firstElementChild.textContent = num(v);
    });
}
function collectSeries(scope) {
  const regions = scope ? [scope] : mapNames;
  return state.dates.map((date, i) => {
    const rows = regions.map(k => state.forecast[k]?.[i]).filter(Boolean);
    const rain = rows.map(r => r.x[0]).filter(valid),
      scores = rows.map(r => r.p).filter(valid);
    return {
      p: scores.length ? Math.max(...scores) : null,
      r: rain.length ? sum(rain) / rain.length : null,
      date
    };
  });
}
function showTimeHint(i) {
  const hint = $('timeHint');
  if (!hint) return;
  hint.hidden = i === null || i === state.day;
  if (hint.hidden) return;
  const s = stripData[i];
  const pct = ((i - firstDay) / (spanDays - 1)) * 100;
  hint.style.setProperty('--over', pct + '%');
  hint.innerHTML = `<strong>${shortDay(s.date)}${i > config.today ? ', prakiraan' : ''}</strong>${asRain(s.r)}<span>${statusOf(s.p)}</span>`;
}
let plotPeak = 1;

function scrubGuide(fraction) {
  const t = fraction * (spanDays - 1),
    i = Math.floor(t),
    a = stripData[firstDay + i]?.r,
    b = stripData[firstDay + i + 1]?.r;
  const point = $('guide').firstElementChild;
  $('guide').style.left = fraction * 100 + '%';
  if (!valid(a) || (t !== i && !valid(b))) {
    point.hidden = true;
    return;
  }
  let lo = 0,
    hi = 1;
  for (let pass = 0; pass < 11; pass++) {
    const u = (lo + hi) * 0.5;
    if (u * (1.5 + u * (u - 1.5)) < t - i) lo = u;
    else hi = u;
  }
  const u = (lo + hi) * 0.5,
    v = t === i ? a : a + (b - a) * u * u * (3 - 2 * u);
  point.hidden = false;
  point.style.top = 96 - (88 * v) / plotPeak + '%';
}
function bindScrubber() {
  const range = $('scrub');
  range.oninput = () => seek(+range.value);
  let queued = 0,
    portion = null;
  const fraction = e => {
    const box = $('curve').getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - box.left) / Math.max(1, box.width)));
  };
  const nearest = f => firstDay + Math.round(f * (spanDays - 1));
  const scrubTo = () => {
    queued = 0;
    if (pointer === null || portion === null) return;
    const next = nearest(portion);
    if (next !== state.day) seek(next);
    scrubGuide(portion);
  };
  range.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    pointer = e.pointerId;
    range.focus({ preventScroll: true });
    range.setPointerCapture(pointer);
    $('plot').classList.add('scrubbing');
    showTimeHint(null);
    portion = fraction(e);
    scrubTo();
  };
  range.onpointermove = e => {
    if (e.pointerId === pointer) {
      portion = fraction(e);
      if (!queued) queued = requestAnimationFrame(scrubTo);
    } else if (e.pointerType === 'mouse') showTimeHint(nearest(fraction(e)));
  };
  const finish = e => {
    if (pointer === null || e.pointerId !== pointer) return;
    if (queued) cancelAnimationFrame(queued);
    if (e.type === 'pointerup') portion = fraction(e);
    scrubTo();
    pointer = null;
    portion = null;
    $('plot')?.classList.remove('scrubbing');
    if ($('guide')) {
      const line = $('guide');
      line.style.left = ((state.day - firstDay) * 100) / (spanDays - 1) + '%';
      line.firstElementChild.style.removeProperty('top');
      line.firstElementChild.hidden = !valid(stripData[state.day]?.r);
    }
    renderList();
    showTimeHint(null);
  };
  range.onpointerup = range.onlostpointercapture = range.onpointercancel = finish;
  range.onpointerleave = range.onblur = () => showTimeHint(null);
  range.onkeydown = e => {
    if (e.key === 'Escape') showTimeHint(null);
    if (['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) stop();
  };
}
function setupPlot() {
  plotKey = '';
  pointer = null;
  $('strip').innerHTML = `<div id="plotHead">
    <div class="key"></div>
    <div id="windowSize" role="group" aria-label="Rentang grafik">
      <button data-span="7">7 hari</button><button data-span="33">33 hari</button>
    </div></div>
    <div id="plot">
      <div id="curve" aria-hidden="true">
        <div id="profile"></div>
        <div id="guide"><i></i></div>
        <div id="timeHint" hidden></div>
      </div>
      <input type="range" id="scrub" min="0" max="${lastIndex()}" aria-label="Pilih tanggal">
    </div>`;
  bindScrubber();
}

function drawProfile(data, peak) {
  const w = 1000,
    step = w / (spanDays - 1);
  const Y = r => 48 - (44 * r) / peak;
  const ahead = Math.max(0, Math.min(100, (100 * (config.today - firstDay)) / (spanDays - 1)));
  let curves = '',
    risks = '',
    dates = '';
  const width = $('curve').clientWidth;
  const every =
    spanDays === 7 ? (width > 390 ? 1 : 2) : Math.max(4, Math.ceil((68 * 32) / Math.max(1, width)));
  for (let i = 0; i < data.length; i++) {
    const { r, p, date } = data[i],
      x = i * step;
    if (valid(r)) {
      const y = Y(r),
        next = data[i + 1]?.r;
      if (valid(next)) {
        const d = `M${x} ${y}C${x + step * 0.5} ${y} ${x + step * 0.5} ${Y(next)} ${x + step} ${Y(next)}`;
        curves += `<path d="${d}V50H${x}Z" fill="url(#rainInk)"/><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.1" vector-effect="non-scaling-stroke" ${i + firstDay >= config.today ? 'stroke-dasharray="4 4"' : ''}/>`;
      }
      if (!valid(next) && !valid(data[i - 1]?.r)) {
        curves += `<path transform="translate(${x} ${y}) scale(${w / Math.max(width, 1)} 1)" d="M0 -3 3 0 0 3 -3 0Z" fill="currentColor"/>`;
      }
    }
    risks += `<i style="--shade:${riskColor(p)}" class="${valid(p) ? '' : 'missing'}"></i>`;
    if (i % every === 0 || i === spanDays - 1) {
      if (i !== spanDays - 1 && i > 0 && width * (1 - i / (spanDays - 1)) < 56) continue;
      dates += `<span style="left:${x / 10}%" data-tick="${firstDay + i}">${shortDay(date)}</span>`;
    }
  }
  $('profile').innerHTML = `<svg viewBox="0 0 1000 50" preserveAspectRatio="none">
    <defs><linearGradient id="rainInk" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="50"><stop stop-color="var(--normal)" stop-opacity=".4"/><stop offset="1" stop-color="var(--normal)" stop-opacity=".06"/></linearGradient></defs>
    <rect x="${ahead * 10}" width="${1000 - ahead * 10}" height="50" fill="var(--paper)"/>
    <path d="M0 4H1000M0 26H1000" stroke="var(--line)" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>
    ${curves}</svg>
    <span class="scaleRain">${num(peak)}</span>
    <div id="bands" style="--inner:${spanDays - 2}">${risks}</div>
    <div id="axis">${dates}</div>`;
}
function timeline() {
  if (waitingRisk()) {
    plotKey = '';
    $('strip').replaceChildren();
    return;
  }
  const hist = state.history,
    local = state.selected;
  $('timeline').classList.toggle('live', !hist);
  $('when').textContent = hist && state.year === -1 ? years.length + ' tahun' : period();
  $('previousDate').ariaLabel = hist ? 'Tahun sebelumnya' : 'Tanggal sebelumnya';
  $('nextDate').ariaLabel = hist ? 'Tahun berikutnya' : 'Tanggal berikutnya';
  $('resetTime').innerHTML = icon('calendar') + (hist ? 'Semua tahun' : 'Hari ini');
  if (hist) {
    annual(local);
    return;
  }
  if (!$('scrub')) setupPlot();
  stripData = collectSeries(local);
  const { r, p } = stripData[state.day],
    place = local || 'Jawa Barat';
  const rainfall = (local ? 'Hujan ' : 'Rata-rata hujan ') + asRain(r);
  const risk = (local ? 'Risiko ' : 'Risiko tertinggi ') + statusOf(p);
  $('plotHead').querySelector('.key').innerHTML = `<b>${icon('pin')}${place}</b>
    <span class="measure">${icon('rain')}<span class="rainWord">${local ? 'Hujan' : 'Rata-rata hujan'}</span> <span class="amount">${asRain(r)}</span></span>
    <span class="category ${valid(p) ? statusOf(p) : ''}"><i aria-hidden="true" ${!valid(p) ? 'hidden' : ''}></i>${risk}</span>`;
  $('windowSize')
    .querySelectorAll('button')
    .forEach(b => b.setAttribute('aria-pressed', +b.dataset.span === spanDays));
  firstDay = Math.max(0, Math.min(firstDay, state.day, lastIndex() + 1 - spanDays));
  if (state.day >= firstDay + spanDays) firstDay = state.day - spanDays + 1;
  const data = stripData.slice(firstDay, firstDay + spanDays);
  const top = Math.max(1, ...data.map(s => s.r).filter(valid));
  const unit = top > 50 ? 10 : top > 10 ? 5 : 1;
  const peak = Math.ceil(top / unit) * unit;
  plotPeak = peak;
  const width = $('curve').clientWidth;
  const key = [local, firstDay, spanDays, width, state.dates[0]].join('/');
  if (plotKey !== key) {
    plotKey = key;
    drawProfile(data, peak);
    transitions.chart();
  }
  const line = $('guide'),
    pct = ((state.day - firstDay) * 100) / (spanDays - 1);
  line.style.left = pct + '%';
  line.style.setProperty('--level', (valid(r) ? (48 - (44 * r) / peak) * 2 : 96) + '%');
  line.firstElementChild.hidden = !valid(r);
  const label = state.day === config.today ? 'Hari ini' : shortDay(state.dates[state.day]);
  line.dataset.label = label;
  $('axis')
    .querySelectorAll('span')
    .forEach(el => (el.hidden = (Math.abs(+el.dataset.tick - state.day) * width) / (spanDays - 1) < 60));
  $('scrub').value = state.day;
  $('scrub').setAttribute(
    'aria-valuetext',
    [period(), state.day > config.today ? 'Prakiraan' : '', place, rainfall, risk]
      .filter(Boolean)
      .join(', ')
  );
  showTimeHint(null);
}
new ResizeObserver(() => {
  if ($('scrub') && !$('timeline').hidden && !state.history && $('strip').clientWidth) timeline();
}).observe($('strip'));
