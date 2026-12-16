function ridgeArt(mm) {
  const level = mm === 0 ? 'dry' : mm < 20 ? 'light' : mm < 50 ? 'medium' : 'heavy';
  const wet = mm > 0,
    heavy = level === 'heavy',
    soft = wet && mm < 10;
  const cloud = `<path d="M0 29C1 20 8 17 17 18C19 11 27 8 34 10C41 -4 63 -3 69 13C80 7 92 13 94 21C102 19 109 24 110 29Z"/>`;

  const rain = Array.from(
    { length: !wet ? 0 : heavy ? 49 : soft ? 9 : mm < 20 ? 17 : 28 },
    (_, i) => {
      const x = (soft ? 266 : 241) + Math.floor(((i * 0.754878 + 0.04) % 1) * (soft ? 89 : 148));
      const y = 65 + Math.floor(((i * 0.56984 + 0.22) % 1) * (heavy ? 39 : 30));
      return `<path d="M${x} ${y}l-${heavy ? 3 : 2} ${heavy ? 9 : 6}" style="animation-delay:-${((i * 0.327) % 1.1).toFixed(2)}s"/>`;
    }
  ).join('');
  return `<svg class="landscape" style="background-image:url(${level}.webp)" viewBox="0 0 400 178" preserveAspectRatio="none" aria-hidden="true" data-sky="${level}" data-rain="${!wet ? 0 : soft ? 1 : mm < 20 ? 2 : heavy ? 4 : 3}">
    <g class="rainStrokes" stroke="${soft ? '#5187a1' : '#317598'}" fill="none" stroke-linecap="round" opacity="${heavy ? 0.56 : soft ? 0.52 : 0.56}" stroke-width="${heavy ? 1.35 : 1}">${rain}</g>
    <g fill="var(--cloud)" transform="translate(${!wet ? 344 : soft ? 264 : 219} ${wet ? 11 : 18}) scale(${!wet ? 0.64 : soft ? 0.83 : 1.37})"><g class="cloudDrift">${cloud}</g></g>
  </svg>`;
}
