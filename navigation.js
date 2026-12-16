const activePage = () =>
  ['manual', 'model', 'simulasi'].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : 'peta';
function route() {
  const previous = document.body.dataset.route;
  if (!previous) {
    showPage();
    atlas.resize();
    return;
  }
  if (previous === activePage()) return;
  const onMap = (name) => name === 'peta' || name === 'simulasi';
  const switchMode = onMap(previous) && onMap(activePage());
  transitions.layout(() => showPage(switchMode), switchMode ? 'simulation' : 'page');
}
function showPage(switchMode = false) {
  const requested = activePage();
  handset.stopScroll();
  handset.dismiss();
  const page = ['manual', 'model'].includes(requested) ? requested : 'peta';
  const simulation = ['simulasi', 'manual'].includes(requested);
  const previous = document.body.dataset.route;
  document.body.dataset.route = requested;
  layers(false);
  if ($('peta').classList.contains('wide')) setWide(false);
  document.querySelectorAll('main').forEach((m) => (m.hidden = m.id !== page));
  document
    .querySelectorAll('nav a')
    .forEach((a) =>
      a.setAttribute(
        'aria-current',
        a.hash === '#' + (simulation ? 'simulasi' : page) ? 'page' : 'false'
      )
    );
  if (!simulation && sim) leaveSimulation();
  if (requested === 'simulasi' && !sim) startSimulation();
  if (requested === 'manual') prepareManual();
  $('readingPages').scrollTop = 0;
  if (switchMode) handset.top();
  else window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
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
document.addEventListener('click', (event) => {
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
