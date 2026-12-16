document.addEventListener(
  'pointerdown',
  () => document.documentElement.classList.add('pointer'),
  true
);
document.addEventListener(
  'keydown',
  (e) => {
    if (e.key === 'Tab' || e.key.startsWith('Arrow'))
      document.documentElement.classList.remove('pointer');
  },
  true
);
const transitions = (() => {
  const active = new WeakMap();
  function play(el, frames, duration) {
    if (!el?.animate || el.hidden) return;
    active.get(el)?.cancel();
    active.set(el, el.animate(frames, { duration, easing: timings.ease }));
  }
  function reveal(el, ms = timings.medium, offset = 0) {
    const frames = offset
      ? [
          { opacity: 0.45, translate: '0 ' + offset + 'px' },
          { opacity: 1, translate: '0 0' },
        ]
      : [{ opacity: 0.45 }, { opacity: 1 }];
    play(el, frames, ms);
  }

  document.addEventListener('click', (event) => {
    if (!event.isTrusted) return;
    const target = event.target.closest('button:enabled,summary,nav a,.manualNav a');
    if (!target || target.getAttribute('aria-disabled') === 'true') return;
    const icon = target.querySelector(':scope > svg');
    if (!icon && target.closest('nav,.manualNav')) return;
    const scale = icon ? '.88' : target.clientWidth > 180 ? '.988' : '.962';
    play(icon || target, [{ scale }, { scale: '1' }], timings.medium);
  });

  function detail(el) {
    reveal(el, timings.panel);
    const card = el.querySelector('.assessment');
    if (card)
      play(
        card,
        [
          { opacity: 0.6, translate: '0 6px' },
          { opacity: 1, translate: '0 0' },
        ],
        timings.panel
      );
  }

  const exits = new Map();
  function capturePanels(ids) {
    return ids
      .map((id) => {
        const el = $(id),
          rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return { el, rect, display: style.display, opacity: style.opacity };
      })
      .filter(({ rect }) => rect.width && rect.height && rect.bottom > 0 && rect.top < innerHeight);
  }
  function fadePanel({ el, rect, display, opacity }, duration, direction = 0) {
    if (el.getClientRects().length || !el.animate) return;
    const previous = el.style.cssText;
    active.get(el)?.cancel();
    el.inert = true;
    el.classList.add('departing');
    el.style.setProperty('display', display, 'important');
    Object.assign(el.style, {
      top: rect.top + 'px',
      left: rect.left + 'px',
      width: rect.width + 'px',
      height: rect.height + 'px',
    });
    const side = ['regions', 'detail', 'connection', 'modes'].includes(el.id);
    const translate = direction ? -direction * 14 + 'px 0' : side ? '0 -14px' : '0 16px';
    const fade = el.animate(
      [
        { opacity, translate: '0 0' },
        { opacity: 0, translate },
      ],
      {
        duration: duration * (direction ? 0.32 : 0.74),
        easing: 'cubic-bezier(.32,0,.42,1)',
        fill: 'forwards',
      }
    );
    const restore = () => {
      exits.delete(fade);
      fade.onfinish = fade.oncancel = null;
      fade.cancel();
      el.inert = false;
      el.classList.remove('departing');
      el.style.cssText = previous;
    };
    exits.set(fade, restore);
    fade.onfinish = fade.oncancel = restore;
  }
  function switchSimulation(update) {
    const direction = sim ? -1 : 1;
    const outgoing = scrollY < 1 ? capturePanels([sim ? 'rainPanel' : 'timeline']) : [];
    const duration = 440;
    update();
    for (const panel of outgoing) fadePanel(panel, duration, direction);
    const incoming = sim ? $('rainPanel') : $('timeline');
    play(
      incoming,
      [
        { opacity: 0, translate: direction * 18 + 'px 0' },
        { opacity: 0, offset: 0.58 },
        { opacity: 1, translate: '0 0' },
      ],
      duration
    );
    for (const tab of $('modes').querySelectorAll('button:not([hidden])'))
      play(
        tab,
        [
          { opacity: 0, translate: direction * 10 + 'px 0' },
          { opacity: 1, translate: '0 0' },
        ],
        duration
      );
    if (sim) {
      reveal($('simMarker'), timings.medium, -6);
      reveal($('simDistribution'), duration, -4);
    }
    for (const el of [$('connection'), state.selected ? $('detail') : $('regions')])
      play(
        el,
        [
          { opacity: 0, translate: '0 ' + -direction * 12 + 'px' },
          { opacity: 1, translate: '0 0' },
        ],
        duration
      );
  }
  function layout(update, kind) {
    const tools = $('maptools'),
      bar = tools.getBoundingClientRect();
    const wasFocused = $('peta').classList.contains('wide');
    active.get(tools)?.cancel();
    for (const restore of exits.values()) restore();
    if (kind === 'simulation' && !wasFocused && !$('mapSlot').classList.contains('moving')) {
      switchSimulation(update);
      return;
    }
    const opening = kind === 'focus' && !wasFocused;
    const panels = opening
      ? capturePanels(['modes', 'regions', 'detail', 'connection', 'timeline'])
      : kind === 'timeline'
        ? capturePanels(['timeline'])
        : [];
    const duration = kind === 'focus' ? (opening ? 580 : 520) : timings.panel;
    const from = $('mapframe').getBoundingClientRect();
    update();
    const page = document.body.dataset.route;
    const focused = $('peta').classList.contains('wide');
    const map = !$('peta').hidden;
    atlas.fitLayout(from, duration, bar, wasFocused);
    const moving = $('mapSlot').classList.contains('moving');
    if (moving) for (const panel of panels) fadePanel(panel, duration);
    if (kind === 'focus') {
      const incoming = focused ? $('focusTime') : $('nav');
      play(incoming, [{ opacity: 0 }, { opacity: 0, offset: 0.24 }, { opacity: 1 }], duration);
      if (!focused) {
        for (const id of ['modes', 'regions', 'detail', 'timeline']) {
          const el = $(id);
          if (el.hidden) continue;
          const start = id === 'timeline' ? '0 10px' : '0 -8px';
          play(
            el,
            [
              { opacity: 0, translate: start },
              { opacity: 1, translate: '0 0' },
            ],
            duration
          );
        }
      }
      if (!moving) reveal($('mapframe'), timings.panel);
      return;
    }
    if (!map) {
      reveal($(page), timings.panel, 12);
      return;
    }
    if (kind === 'page') {
      if (!from.width) reveal($('mapframe'), timings.panel);
      reveal(tools, timings.medium);
      if (!focused) reveal($('modes'), timings.medium);
    }
    if (kind === 'timeline') return;
    if (!focused) {
      reveal(state.selected ? $('detail') : $('regions'), timings.panel);
      reveal(sim ? $('rainPanel') : $('timeline'), timings.panel);
    }
  }
  function chart() {
    if (pointer === null) reveal($('profile'), timings.medium);
  }
  function time(direction) {
    if (pointer !== null) return;
    play(
      $('when'),
      [
        { opacity: 0.5, translate: direction * 6 + 'px 0' },
        { opacity: 1, translate: '0 0' },
      ],
      timings.medium
    );
  }
  function mode() {
    const modes = $('modes'),
      next = modes.querySelector('[aria-pressed=true]')?.id;
    if (!sim && next && modes.dataset.active && modes.dataset.active !== next) reveal($('strip'));
    modes.dataset.active = next || '';
  }
  function focusInfo() {
    const el = $('focusInfo'),
      k = state.selected;
    el.hidden = !k || !$('peta').classList.contains('wide');
    if (el.hidden) return;
    const p = value(k);
    const message = waitingRisk()
      ? state.loading
        ? 'Memuat cuaca'
        : 'Data cuaca belum ada'
      : state.history
        ? num(p) + ' kejadian'
        : !valid(p)
          ? missingLabel(k)
          : sim
            ? 'Simulasi ' + statusOf(p)
            : statusOf(p);
    const chance = !state.history && !waitingRisk() && chanceLabel(p, k);
    el.innerHTML =
      atlas.miniature(k) +
      '<span><b>' +
      k +
      '</b><small>' +
      message +
      (chance ? ' ' + chance : '') +
      ', ' +
      period() +
      '</small></span>' +
      icon('right');
    el.ariaLabel = 'Buka detail ' + k + ', ' + message;
  }
  $('focusInfo').onclick = () => {
    wide(false);
    $('close').focus({ preventScroll: true });
    if (handset.mobile()) $('detail').scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  for (const area of [$('list'), $('suggestions')]) {
    const link = (e) => {
      const btn = e.target.closest('[data-k]');
      if (btn && !narrow() && (!e.pointerType || e.pointerType === 'mouse'))
        atlas.preview(btn.dataset.k);
    };
    area.addEventListener('pointerover', link);
    area.addEventListener('focusin', link);
    for (const event of ['pointerleave', 'focusout'])
      area.addEventListener(event, () => atlas.preview(null));
  }
  return { detail, chart, time, mode, reveal, focusInfo, layout };
})();
