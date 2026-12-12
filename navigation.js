const activePage = () =>
  ['manual', 'model', 'simulasi'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'peta';
let weatherReceived = 0;
const localTime = stamp =>
  stamp
    ? new Date(stamp).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: config.zone
      })
    : '';
const localDay = stamp =>
  new Date(stamp).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: config.zone });
function updateStamp() {
  const page = activePage(),
    archive = page === 'model' || page === 'manual' || (page === 'peta' && state.history);
  const stamp = weatherReceived,
    available = state.forecastReady,
    loading = state.loading;
  const label =
    page === 'manual'
      ? 'Sumber data'
      : page === 'model'
        ? 'Data penelitian'
        : archive
          ? 'Arsip banjir'
          : loading || !available || !stamp
            ? 'Sumber data'
            : 'Diperbarui ' +
              (localDay(stamp) === localDay(Date.now()) ? '' : localDay(stamp) + ' ') +
              localTime(stamp) +
              ' WIB';
  const clock = $('clock');
  clock.innerHTML = icon('clock') + '<span>' + label + '</span>';
  clock.ariaLabel = label + '. Lihat sumber dan pembaruan data';
  const row = (name, stamp, loading, ok) => {
    const value = loading
      ? 'Memuat'
      : !ok || !stamp
        ? 'Belum terhubung'
        : localDay(stamp) + ', ' + localTime(stamp);
    return '<div><span>' + name + '</span><b>' + value + '</b></div>';
  };
  $('freshRows').innerHTML =
    row('Cuaca Open-Meteo', weatherReceived, state.loading, state.forecastReady) +
    '<div><span>Riwayat banjir</span><b>2020 sampai 2025</b></div>';
  $('syncAll').disabled = state.loading;
  $('syncAll').setAttribute('aria-busy', String($('syncAll').disabled));
}
function sources(open) {
  $('freshPanel').hidden = !open;
  $('clock').setAttribute('aria-expanded', open);
  if (open) {
    layers(false);
    updateStamp();
    transitions.reveal($('freshPanel'), timings.medium, 6);
  }
}
$('clock').onclick = () => sources($('freshPanel').hidden);
$('syncAll').onclick = () => {
  loadWeather();
};
document.addEventListener('click', e => {
  if (!e.composedPath().includes($('freshness'))) sources(false);
});
function route() {
  const previous = document.body.dataset.route;
  if (!previous) {
    showPage();
    atlas.resize();
    return;
  }
  if (previous === activePage()) return;
  transitions.layout(showPage, 'page');
}
function showPage() {
  const requested = activePage();
  handset.dismiss();
  const page = ['manual', 'model'].includes(requested) ? requested : 'peta';
  const simulation = ['simulasi', 'manual'].includes(requested);
  const previous = document.body.dataset.route;
  document.body.dataset.route = requested;
  layers(false);
  sources(false);
  stop();
  if ($('peta').classList.contains('wide')) setWide(false);
  document.querySelectorAll('main').forEach(m => (m.hidden = m.id !== page));
  document
    .querySelectorAll('nav a')
    .forEach(a =>
      a.setAttribute('aria-current', a.hash === '#' + (simulation ? 'simulasi' : page) ? 'page' : 'false')
    );
  if (!simulation && sim) leaveSimulation();
  if (requested === 'simulasi' && !sim) startSimulation();
  if (requested === 'manual') prepareManual();
  updateStamp();
  $('readingPages').scrollTop = 0;
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  if (page === 'peta') {
    transitions.mode();
    if (previous === 'manual') {
      render();
      transitions.reveal($('rainPanel'));
    }
  }
}

function navigate(name) {
  const hash = '#' + name;
  if (location.hash === hash) return;
  history.pushState(null, '', hash);
  route();
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (
    !link ||
    event.defaultPrevented ||
    event.button ||
    event.metaKey ||
    event.altKey ||
    event.ctrlKey ||
    event.shiftKey
  )
    return;
  if (!['#peta', '#simulasi', '#model', '#manual'].includes(link.hash)) return;
  event.preventDefault();
  navigate(link.hash.slice(1));
});
window.addEventListener('hashchange', route);
