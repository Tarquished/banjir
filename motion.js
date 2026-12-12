document.addEventListener('pointerdown', () => document.documentElement.classList.add('pointer'), true);
document.addEventListener(
  'keydown',
  e => {
    if (e.key === 'Tab' || e.key.startsWith('Arrow')) document.documentElement.classList.remove('pointer');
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
          { opacity: 1, translate: '0 0' }
        ]
      : [{ opacity: 0.45 }, { opacity: 1 }];
    play(el, frames, ms);
  }

  document.addEventListener('click', event => {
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
          { opacity: 1, translate: '0 0' }
        ],
        timings.panel
      );
  }

  const exits = new Map();
  function capturePanels(ids) {
    return ids
      .map(id => {
        const el = $(id),
          rect = el.getBoundingClientRect();
        return { el, rect, display: getComputedStyle(el).display };
      })
      .filter(({ rect }) => rect.width && rect.height && rect.bottom > 0 && rect.top < innerHeight);
  }
  function fadeBehindMap({ el, rect, display }, duration) {
    if (el.getClientRects().length || !el.animate) return;
    const previous = el.style.cssText;
    el.inert = true;
    el.classList.add('departing');
    Object.assign(el.style, {
      display,
      top: rect.top + 'px',
      left: rect.left + 'px',
      width: rect.width + 'px',
      height: rect.height + 'px'
    });
    const side = ['regions', 'detail', 'connection', 'modes'].includes(el.id);
    const fade = el.animate(
      [
        { opacity: 1, translate: '0 0' },
        { opacity: 0, translate: side ? '0 -14px' : '0 16px' }
      ],
      { duration: duration * 0.74, easing: 'cubic-bezier(.32,0,.42,1)' }
    );
    const restore = () => {
      exits.delete(fade);
      fade.onfinish = fade.oncancel = null;
      el.inert = false;
      el.classList.remove('departing');
      el.style.cssText = previous;
    };
    exits.set(fade, restore);
    fade.onfinish = fade.oncancel = restore;
  }
  function layout(update, kind) {
    const tools = $('maptools'),
      bar = tools.getBoundingClientRect();
    const wasFocused = $('peta').classList.contains('wide');
    active.get(tools)?.cancel();
    for (const [fade, restore] of exits) {
      restore();
      fade.cancel();
    }
    const opening = kind === 'focus' && !wasFocused;
    const panels = opening
      ? capturePanels(['modes', 'regions', 'detail', 'connection', 'footerMap', 'timeline'])
      : kind === 'clock'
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
    if (moving) for (const panel of panels) fadeBehindMap(panel, duration);
    if (kind === 'focus') {
      const incoming = focused ? $('focusTime') : $('nav');
      play(incoming, [{ opacity: 0 }, { opacity: 0, offset: 0.24 }, { opacity: 1 }], duration);
      if (!focused) {
        for (const id of ['modes', 'regions', 'detail', 'timeline', 'footerMap']) {
          const el = $(id);
          if (el.hidden) continue;
          const start = ['timeline', 'footerMap'].includes(id) ? '0 10px' : '0 -8px';
          play(
            el,
            [
              { opacity: 0, translate: start },
              { opacity: 1, translate: '0 0' }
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
    if (kind === 'clock') return;
    if (!focused) {
      reveal(state.selected ? $('detail') : $('regions'), timings.panel);
      reveal(sim ? $('rainPanel') : $('timeline'), timings.panel);
    }
  }
  function chart() {
    if (pointer === null && !interval) reveal($('profile'), timings.medium);
  }
  function time() {
    if (pointer === null) reveal($('when'));
  }
  function mode() {
    const modes = $('modes'),
      next = modes.querySelector('[aria-pressed=true]')?.id;
    if (next && modes.dataset.active && modes.dataset.active !== next)
      reveal(sim ? $('rainPanel') : $('strip'));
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
        : 'Cuaca belum tersedia'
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
    const link = e => {
      const btn = e.target.closest('[data-k]');
      if (btn && !narrow() && (!e.pointerType || e.pointerType === 'mouse')) atlas.preview(btn.dataset.k);
    };
    area.addEventListener('pointerover', link);
    area.addEventListener('focusin', link);
    for (const event of ['pointerleave', 'focusout'])
      area.addEventListener(event, () => atlas.preview(null));
  }
  return { detail, chart, time, mode, reveal, focusInfo, layout };
})();
