function archiveSummary(k) {
  const g = G.kabs[k],
    count = pastCount(k);
  const peak = Math.max(...g.per_year);
  const top = years.filter((_, i) => g.per_year[i] === peak);
  const line =
    state.year < 0
      ? peak
        ? 'Paling banyak pada ' + top.join(' dan ') + ', dengan ' + num(peak) + ' kejadian.'
        : 'Belum ada kejadian tercatat untuk periode ini.'
      : 'Dari ' + num(g.events) + ' kejadian yang tercatat selama 2020 sampai 2025.';
  return `<section class="historyIntro">
    <div class="historyTotal"><strong>${num(count)}</strong> kejadian banjir <span>${period()}</span></div>
    <p>${line}</p>
    ${k === cimahi && (state.year < 0 || years[state.year] === irbi.year) ? annualIndex() : ''}
      <button type="button" class="jumpTime" id="seeYears">${icon('chart')}Pilih tahun${icon('right')}</button>
  </section>`;
}
function inspectPeriod() {
  stop();
  if (state.history) {
    const year = state.year === -1 ? years.length - 1 : state.year;
    $('annual')
      ?.querySelector('[data-index="' + year + '"]')
      ?.focus({ preventScroll: true });
  } else {
    if (spanDays !== 7) $('windowSize').querySelector('[data-span="7"]').click();
    $('scrub').focus({ preventScroll: true });
  }
  $('timeline').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  transitions.reveal($('strip'));
}
