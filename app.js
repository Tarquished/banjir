function renderSummary() {
  $('find').querySelector('h2').textContent = state.history ? 'Kejadian banjir' : 'Risiko banjir';
  pressed('current', !sim && !state.history);
  pressed('history', !sim && state.history);
  pressed('rainTab', !!sim);
  for (const id of ['current', 'history']) $(id).hidden = !!sim;
  for (const id of ['rainTab', 'manualTab']) $(id).hidden = !sim;
  $('modes').ariaLabel = sim ? 'Pilihan simulasi' : 'Mode peta';
  updateStamp();
  updateBackView();
  const pending = waitingRisk();
  $('peta').classList.toggle('awaiting', pending);
  $('weatherGate').hidden = !pending;
  $('player').hidden = $('strip').hidden = pending;
  $('mapframe').setAttribute('aria-busy', String(pending && state.loading));
  if (pending) $('weatherGate').append($('network'));
  else if ($('network').parentNode !== $('connection')) $('simSummary').before($('network'));
  $('network').setAttribute('aria-busy', String(state.loading));
  $('peta').classList.toggle('simulating', !!sim);
  $('timeline').hidden = !!sim;
  $('rainPanel').hidden = !sim;
  $('network').hidden =
    !!sim ||
    state.history ||
    (!state.loading && !state.weatherError && mapNames.every(k => valid(score(k))));
  $('simSummary').hidden = !sim;
  $('simMarker').hidden = !sim;
  $('connection').hidden = !sim && (pending || $('network').hidden);
  $('peta').classList.toggle('historyMode', state.history && !sim);
  $('peta').classList.toggle('daily', !state.history && !sim);
  transitions.mode();
  const counts = mapNames.map(score).filter(valid);
  $('summary').innerHTML = pending
    ? `<span>${names.length} kabupaten dan kota</span>`
    : state.history
      ? `<span>${period()}</span>`
      : ['Siaga', 'Waspada', 'Normal']
          .map(s => `<span class="flag ${s}">${counts.filter(p => statusOf(p) === s).length} ${s}</span>`)
          .join('');
  if (!$('network').hidden) {
    const retry = '<button id="retry">' + icon('retry') + 'Coba lagi</button>';
    $('network').innerHTML = pending
      ? state.loading
        ? '<strong>Memuat data cuaca</strong>'
        : '<strong>Cuaca belum tersedia</strong>' + retry
      : state.loading
        ? icon('rain') + 'Memperbarui cuaca'
        : state.weatherError
          ? icon('info') + 'Pembaruan gagal. Data terakhir masih ditampilkan.' + retry
          : icon('rain') + 'Data cuaca sebagian' + retry;
    if ($('retry')) $('retry').onclick = loadWeather;
  } else $('network').replaceChildren();
  if (sim) {
    simulationContext();
    renderSimSummary();
  }
  $('listGuide').hidden = pending || state.history;
  $('list').setAttribute(
    'aria-label',
    state.history ? 'Jumlah kejadian per wilayah' : 'Risiko banjir per wilayah'
  );
  $('list').setAttribute('role', 'group');
  const eventYear = state.history && state.year >= 0 ? years[state.year] : null;
  const eventCount = eventYear ? G.events.filter(p => p[2] === eventYear).length : G.events.length;
  $('eventCount').textContent = num(eventCount) + ' titik' + (eventYear ? ' pada ' + eventYear : '');
  layerState();
}
function item(k) {
  const v = value(k),
    known = valid(v);
  if (waitingRisk()) return `<button data-k="${k}">${atlas.miniature(k)}<span>${k}</span></button>`;
  const display = known && !state.history ? chanceLabel(v, k) : '';
  const label = known
    ? state.history
      ? num(v) + ' kejadian'
      : statusOf(v) + (display ? ', perkiraan peluang banjir ' + display : '')
    : missingLabel(k);
  return `<button data-k="${k}" aria-label="${k}, ${label}">
    ${atlas.miniature(k)}<span>${k}</span>${state.history ? '' : flag(v)}
    ${known ? (state.history ? `<b>${num(v)}</b>` : `<b class="rowChance">${display}</b>`) : `<b><small>${sim ? 'Belum lengkap' : 'Tanpa data'}</small></b>`}</button>`;
}

function patchList() {
  for (const b of document.querySelectorAll('#list [data-k],#suggestions:not([hidden]) [data-k]')) {
    const k = b.dataset.k,
      p = value(k);
    if (!valid(p)) continue;
    const status = statusOf(p),
      color = 'rgb(' + colorAt(p, false) + ')';
    const path = b.querySelector('path'),
      badge = b.querySelector('.flag');
    path.setAttribute('fill', color);
    path.setAttribute('stroke', color);
    badge.textContent = status;
    badge.className = 'flag ' + status;
    const label = chanceLabel(p, k);
    b.querySelector('.rowChance').textContent = label;
    b.setAttribute('aria-label', k + ', ' + status + (label ? ', peluang ' + label : ''));
  }
}
function rankedRegions() {
  const list = names.slice();
  if (state.sorted) list.sort((a, b) => (value(b) ?? -1) - (value(a) ?? -1));
  return list;
}
function renderList() {
  const list = rankedRegions();
  const focus = document.activeElement?.dataset.k;
  $('list').innerHTML = list.map(item).join('');
  if (!$('suggestions').hidden) suggest();
  if (focus) $('list').querySelector(`[data-k="${focus}"]`)?.focus({ preventScroll: true });
}
const query = $('query'),
  suggestions = $('suggestions');
function suggest() {
  const options = findRegions(query.value);
  suggestions.innerHTML =
    options.map(item).join('') || '<p class="empty">Wilayah tidak ditemukan. Periksa ejaannya.</p>';
  const opening = suggestions.hidden;
  suggestions.hidden = false;
  layers(false);
  handset.fit();
  if (opening) transitions.reveal(suggestions, timings.medium, -6);
}
query.onfocus = query.oninput = query.onclick = suggest;
$('closeSearch').onclick = () => {
  query.value = '';
  handset.dismiss();
  $('surface').focus({ preventScroll: true });
};
$('lookup').onkeydown = e => {
  if (e.target !== query && !e.target.closest('#suggestions')) return;
  if (e.target === query && suggestions.hidden && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key))
    suggest();
  const buttons = [...suggestions.querySelectorAll('button')],
    i = buttons.indexOf(document.activeElement);
  if (e.key === 'Enter' && i < 0 && buttons.length) {
    e.preventDefault();
    buttons[0].click();
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (suggestions.hidden) suggest();
    const index = i + (e.key === 'ArrowDown' ? 1 : -1);
    if (index < 0) query.focus();
    else buttons[index]?.focus();
  }
};
document.addEventListener('click', e => {
  if (!e.target.closest('#lookup')) suggestions.hidden = true;
});
$('lookup').onfocusout = e => {
  if (e.relatedTarget && !$('lookup').contains(e.relatedTarget)) suggestions.hidden = true;
};
$('sort').onclick = () => {
  state.sorted = !state.sorted;
  $('sort').innerHTML = icon('sort') + (state.sorted ? 'Tertinggi' : 'Abjad');
  renderList();
  $('list').scrollTop = 0;
};
$('list').onclick = suggestions.onclick = e => {
  const b = e.target.closest('[data-k]');
  if (!b) return;
  selectRegion(b.dataset.k);
};
function selectRegion(k, restore = null) {
  const previous = state.selected;
  if (k !== previous) outlookStart = null;
  if (!restore && previous !== k) rememberView(k);
  updateBackView();
  stop();
  query.value = '';
  suggestions.hidden = true;
  suggestions.replaceChildren();
  layers(false);
  if (sim && rainFrame) flushRain();
  if (k && k === previous && !restore) {
    handset.dismiss();
    atlas.focus(k);
    handset.reveal();
    return;
  }
  state.selected = k;
  if (sim) {
    computeScenario();
    render(true);
  } else {
    renderDetail(true);
    timeline();
  }
  if (restore) atlas.restore(restore.camera);
  else atlas.focus(k);
  if (k) {
    ($('focusInfo').hidden ? $('close') : $('focusInfo')).focus({ preventScroll: true });
    handset.reveal();
  } else if (previous) {
    transitions.reveal($('regions'));
    if (handset.mobile()) handset.top();
    else $('list').querySelector(`[data-k="${previous}"]`)?.focus({ preventScroll: true });
  }
}
function renderDetail(reset = false) {
  const k = state.selected,
    d = $('detail'),
    tools = $('connection');
  transitions.focusInfo();
  if (d.contains(tools)) d.before(tools);
  d.hidden = !k;
  $('peta').classList.toggle('selected', !!k);
  if (!k) return;
  const r = rowFor(k);
  const daily = !state.history && !sim;
  const body = waitingRisk()
    ? ''
    : sim
      ? simulationBody(k)
      : state.history
        ? archiveSummary(k)
        : dailySummary(k, r);
  const more =
    daily && valid(r?.p)
      ? `<div class="readingFolds">${explainChance(k, r.p)}${riskExplanation(k, r)}</div>`
      : '';
  const previousScroll = d.scrollTop;
  const priorSky = daily && !reset && pointer === null ? d.querySelector('.landscape') : null;
  const previousDate = d.querySelector('.valley time')?.dateTime;
  const opened = [...d.querySelectorAll('details[open]:not(.closing)')].map(el => el.id || el.className);
  d.innerHTML = `<div class="row"><span class="regionMark" aria-hidden="true">${atlas.miniature(k)}</span><h2>${k}</h2><button aria-label="Tutup detail" id="close">${icon('close')}</button></div>
    ${body}${more}`;
  if (!sim) d.append(tools);
  if (daily) {
    bindOutlook(d);
    bindFolds(d);
  }
  const nextSky = priorSky && d.querySelector('.landscape');
  if (nextSky && priorSky.dataset.rain === nextSky.dataset.rain) {
    nextSky.replaceWith(priorSky);
  } else if (nextSky) {
    nextSky.after(priorSky);
    const effect = priorSky.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: timings.medium,
      easing: timings.ease
    });
    effect.oncancel = effect.onfinish = () => priorSky.remove();
  }
  if (sim) {
    updateComparison();
    bindFolds(d);
  }
  if (!reset)
    for (const el of d.querySelectorAll('details')) el.open = opened.includes(el.id || el.className);
  if (reset) transitions.detail(d);
  else if (
    previousDate &&
    previousDate !== d.querySelector('.valley time')?.dateTime &&
    pointer === null &&
    !interval
  ) {
    for (const el of d.querySelectorAll('.chanceHero, .conditions strong'))
      transitions.reveal(el, timings.medium, 3);
  }
  const experiment = $('tryRain');
  if (experiment) experiment.onclick = () => navigate('simulasi');
  d.scrollTop = reset ? 0 : previousScroll;
  $('close').onclick = () => selectRegion(null);
  const jump = $('seeWeek') || $('seeYears');
  if (jump) jump.onclick = inspectPeriod;
}

function legend() {
  const pending = waitingRisk();
  $('legend').hidden = pending;
  if (pending) {
    $('legend').replaceChildren();
    return;
  }
  const max = highest();
  $('legend').innerHTML = state.history
    ? `<b>Kejadian banjir</b><div class="swatches">${annualColors.map((c, i) => `<i style="background:${c}" title="${Math.ceil((max * i) / 6)} sampai ${i === 5 ? max : Math.ceil((max * (i + 1)) / 6) - 1}"></i>`).join('')}</div><div class="ends"><span>0</span><span>${num(max)}</span></div>`
    : `<b>${sim ? 'Risiko simulasi' : 'Risiko banjir'}</b><div class="scoreKey">${[
        'Normal',
        'Waspada',
        'Siaga'
      ]
        .map(s => {
          return `<div class="${s}"><i aria-hidden="true"></i>${s}</div>`;
        })
        .join('')}</div>`;
  $('mapframe').classList.toggle('riskView', !state.history);
  if (!state.history) {
    if (mapNames.some(k => !valid(value(k))))
      $('legend').innerHTML += '<small><i class="hatch"></i> Tanpa data</small>';
  }
}
function render(reset = false) {
  atlas.refresh();
  renderSummary();
  if (pointer === null) renderList();
  renderDetail(reset);
  if (!sim) timeline();
  legend();
  $('sort').innerHTML = icon('sort') + (state.sorted ? 'Tertinggi' : 'Abjad');
}
function showMode(history) {
  stop();
  outlookStart = null;
  state.history = history;
  state.day = config.today;
  state.year = -1;
  render();
}
function goMap(history) {
  if (sim) {
    leaveSimulation();
    if (state.history === history) return;
  }
  if (history !== state.history) transitions.layout(() => showMode(history), 'mode');
  if (waitingRisk() && !state.loading) loadWeather();
}
$('current').onclick = () => goMap(false);
$('history').onclick = () => goMap(true);

async function loadWeather() {
  if (state.weatherPending) return;
  state.weatherPending = true;
  state.loading = true;
  renderSummary();
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch(requestURL(true), { signal: controller.signal });
    if (!res.ok) throw Error('HTTP ' + res.status);
    const dates = daysFrom(todayWIB()),
      forecast = decodeForecast(await res.json(), dates);
    state.forecast = forecast;
    state.dates = dates;
    state.forecastReady = true;
    state.weatherError = false;
    weatherReceived = Date.now();
    plotKey = '';
    if (sim) loadReference();
    if (activePage() === 'manual') prepareManual();
  } catch (error) {
    console.warn('Cuaca dari Open-Meteo tidak tersedia.', error.message);
    state.weatherError = true;
    if (state.forecastReady && state.dates[config.today] !== todayWIB()) {
      state.forecastReady = false;
      state.forecast = {};
      state.dates = daysFrom(todayWIB());
      weatherReceived = 0;
      if (sim) loadReference();
      if (waitingRisk()) stop();
    }
  } finally {
    clearTimeout(timer);
    state.weatherPending = false;
    state.loading = false;
    updateStamp();
    render();
  }
}
const layerInputs = Array.from($('layerMenu').querySelectorAll('input'));
const rainStations = covered.reduce((sum, k) => sum + G.kabs[k].stations, 0);
$('stationCount').textContent = num(G.stations.length) + ' lokasi';
$('showStations').setAttribute(
  'aria-label',
  'Stasiun hujan, ' + num(G.stations.length) + ' lokasi, ' + num(rainStations) + ' dipakai model'
);
function layerState() {
  const dirty = layerInputs.some(el => el.checked !== el.defaultChecked);
  $('restoreLayers').setAttribute('aria-disabled', String(!dirty));
  $('layers').classList.toggle('changed', dirty);
}
function layers(open) {
  const panel = $('layerMenu');
  if (open === !panel.hidden) return;
  if (open) {
    handset.fit();
    layerState();
    suggestions.hidden = true;
    sources(false);
  }
  panel.hidden = !open;
  if (open) {
    panel.scrollTop = 0;
    transitions.reveal(panel, timings.medium, -6);
  }
  if (open && narrow() && !handset.split() && !$('peta').classList.contains('wide')) {
    const map = $('mapframe').getBoundingClientRect();
    if (
      map.top < $('maptools').getBoundingClientRect().bottom - 4 ||
      map.bottom > panel.getBoundingClientRect().top
    )
      handset.reveal();
  }
  atlas.schedule();
  $('layers').setAttribute('aria-expanded', open);
}
$('closeLayers').onclick = () => {
  layers(false);
  $('layers').focus({ preventScroll: true });
};
$('layers').onclick = () => layers($('layerMenu').hidden);
$('layers').onkeydown = e => {
  if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey && !$('layerMenu').hidden)) {
    e.preventDefault();
    layers(true);
    $('showNames').focus({ preventScroll: true });
  }
};
$('restoreLayers').onclick = () => {
  if ($('restoreLayers').getAttribute('aria-disabled') === 'true') return;
  for (const el of layerInputs) el.checked = el.defaultChecked;
  layerState();
  atlas.schedule();
};
$('layerMenu').onchange = () => {
  layerState();
  atlas.schedule();
};
function dismissLayer(e) {
  if (!e.target.closest('#layers,#layerMenu')) layers(false);
}
document.addEventListener('pointerdown', dismissLayer);
document.addEventListener('click', dismissLayer);
document.addEventListener('focusin', dismissLayer);
function wide(on) {
  const changed = on !== $('peta').classList.contains('wide');
  if (changed) transitions.layout(() => setWide(on), 'focus');
}
function setWide(on) {
  $('peta').classList.toggle('wide', on);
  transitions.focusInfo();
  handset.fullscreen(on);
  transitions.mode();
  $('expand').innerHTML = icon(on ? 'shrink' : 'expand') + '<span>' + (on ? 'Keluar' : 'Fokus') + '</span>';
  $('expand').ariaLabel = on ? 'Keluar dari mode fokus' : 'Mode fokus';
  pressed('expand', on);
  pressed('focusTime', false);
  $('peta').classList.remove('revealTime');
  handset.placeSummary();
  $('focusTime').hidden = !on || !!sim;
  $('focusTime').innerHTML = icon('calendar') + '<span>Waktu</span>';
  layers(false);
}
$('focusTime').onclick = () =>
  transitions.layout(() => {
    const shown = $('peta').classList.toggle('revealTime');
    pressed('focusTime', shown);
    handset.placeSummary();
    if (shown) {
      timeline();
      transitions.reveal($('timeline'));
    }
  }, 'clock');
$('expand').onclick = () => wide(!$('peta').classList.contains('wide'));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (!$('freshPanel').hidden) {
      sources(false);
      $('clock').focus();
    } else if ($('peta').classList.contains('wide') && suggestions.hidden && $('layerMenu').hidden) {
      wide(false);
      $('expand').focus({ preventScroll: true });
    } else if (!suggestions.hidden) {
      suggestions.hidden = true;
      query.blur();
    } else if (!$('layerMenu').hidden) {
      layers(false);
      $('layers').focus({ preventScroll: true });
    } else if (!$('peta').hidden && state.selected) selectRegion(null);
  }
});
const adaptSearch = () => {
  query.placeholder =
    $('query').clientWidth < 160
      ? 'Cari'
      : $('query').clientWidth < 300
        ? 'Cari wilayah'
        : 'Cari kabupaten atau kota';
};
new ResizeObserver(adaptSearch).observe(query);
adaptSearch();
route();
render();
loadWeather();
