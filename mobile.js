const handset = (() => {
  const root = document.documentElement,
    vv = window.visualViewport;
  const layout = matchMedia(
    '(min-aspect-ratio:5/4) and (max-width:860px), (min-aspect-ratio:5/3) and (pointer:coarse) and (max-width:1280px)'
  );
  const split = () => root.classList.contains('split'),
    mobile = () => narrow() || split();
  let scrollFrame = 0;
  function stopScroll() {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
  }
  function top() {
    stopScroll();
    const distance = scrollY;
    if (distance < 1) return;
    const duration = Math.min(540, timings.medium + distance * 0.22);
    const start = performance.now();
    const step = (now) => {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const y = distance * (1 - t) ** 3 * (1 + 3 * t);
      window.scrollTo({ top: y, behavior: 'instant' });
      scrollFrame = t < 1 ? requestAnimationFrame(step) : 0;
    };
    scrollFrame = requestAnimationFrame(step);
  }
  for (const event of ['pointerdown', 'touchstart', 'wheel', 'keydown'])
    window.addEventListener(event, stopScroll, { passive: true, capture: true });
  let resizeFrame = 0,
    previousScroll = 0,
    fullHeight = innerHeight,
    fullWidth = innerWidth;
  const expanded = () => $('peta').classList.contains('wide');
  function reveal() {
    if (expanded() || !mobile()) return;
    if (split()) {
      top();
      return;
    }
    const map = $('mapframe'),
      box = map.getBoundingClientRect();
    const visible =
      box.top >= $('maptools').getBoundingClientRect().bottom - 1 &&
      box.bottom <= innerHeight - $('nav').offsetHeight - 48;
    if (!visible) map.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  function insets(height, focus = Number(expanded())) {
    const top = split() ? 48 : 12 + (Math.min(88, height * 0.23) - 12) * focus;
    const bottom = split() ? 42 : narrow() ? 45 : innerWidth <= 1280 ? 48 : 26;
    return { top, bottom };
  }
  function dismiss() {
    $('suggestions').hidden = true;
    if (document.activeElement === $('query')) $('query').blur();
  }
  function fullscreen(on) {
    stopScroll();
    if (on) previousScroll = scrollY;
    root.classList.toggle('mapOpen', on);
    document.querySelector('header').inert = on;
    $('peta').scrollTop = 0;
    if (!on && mobile()) window.scrollTo({ top: previousScroll, behavior: 'instant' });
  }
  function fit() {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      const active = document.activeElement,
        editing = active.matches('input[type=number],input[type=search]');
      const height = vv?.height || innerHeight,
        offset = vv?.offsetTop || 0;
      if (!editing || innerWidth !== fullWidth) {
        fullHeight = innerHeight;
        fullWidth = innerWidth;
      }
      const keyboard = editing && height < Math.max(fullHeight, innerHeight) * 0.85;

      if (!keyboard && split() !== layout.matches) arrange();
      root.classList.toggle('editing', keyboard && mobile());
      if (mobile() && !$('peta').hidden) {
        const bottom = $('query').getBoundingClientRect().bottom;
        const dock = split() || expanded() || keyboard ? 0 : $('nav').offsetHeight;
        const room = Math.max(48, Math.floor(height + offset - bottom - 16 - dock));
        root.style.setProperty('--menu-room', room + 'px');
      }
      if (keyboard && active.type === 'number') {
        const r = active.getBoundingClientRect();
        if (r.bottom > height + offset - 8 || r.top < offset + 70)
          active.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    });
  }
  function placeSummary() {
    const panel = $('peta'),
      link = $('focusInfo');
    const beside =
      split() &&
      expanded() &&
      ['simulating', 'revealTime'].some((c) => panel.classList.contains(c));
    if (beside && link.parentNode !== panel) panel.insertBefore(link, $('timeline'));
    if (!beside && link.parentNode !== $('mapframe'))
      $('mapframe').insertBefore(link, $('overview'));
  }
  function arrange() {
    root.classList.toggle('split', layout.matches);
    placeSummary();
    fit();
  }
  arrange();
  layout.addEventListener('change', fit);
  addEventListener('resize', fit, { passive: true });
  vv?.addEventListener('resize', fit, { passive: true });
  vv?.addEventListener('scroll', fit, { passive: true });
  document.addEventListener('focusin', fit);
  document.addEventListener('focusout', fit);
  $('nav').addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (a && mobile() && a.hash === (location.hash || '#peta')) {
      e.preventDefault();
      dismiss();
      top();
    }
  });
  $('surface').addEventListener('pointerdown', dismiss);
  return { mobile, split, top, stopScroll, reveal, fit, fullscreen, insets, dismiss, placeSummary };
})();
