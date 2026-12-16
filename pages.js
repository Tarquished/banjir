const { air, laut, kuning, jingga, merah, marun } = mapColors;
document.documentElement.style.setProperty(
  '--risk',
  `linear-gradient(90deg,${air},${laut} ${config.waspada * 100}%,${kuning} ${config.waspada * 100}%,${jingga} ${config.siaga * 100}%,${merah} ${config.siaga * 100}%,${marun})`
);
function precisionRecall() {
  const X = (v) => 42 + v * 385,
    Y = (v) => 225 - v * 202;
  const markers = [
    ['Siaga', I.siaga, merah],
    ['Waspada', I.waspada, jingga],
  ];
  return `<svg viewBox="0 0 450 275" role="img" aria-label="Kurva presisi terhadap sensitivitas pada data uji">
   ${[0, 0.25, 0.5, 0.75, 1].map((t) => `<path d="M42 ${Y(t)}H427M${X(t)} 23V225" stroke="var(--line)"/><text x="35" y="${Y(t) + 4}" text-anchor="end">${num(t, 2)}</text><text x="${X(t)}" y="246" text-anchor="middle">${num(t, 2)}</text>`).join('')}
   <text x="42" y="12">Presisi</text><text x="427" y="272" text-anchor="end">Sensitivitas</text>
   <path d="M42 ${Y(I.base)}H427" stroke="var(--sub)" stroke-dasharray="4 4"/>
   <path d="${I.pr.map(([r, p], i) => (i ? 'L' : 'M') + X(r) + ' ' + Y(p)).join(' ')}" stroke="var(--normal)" fill="none" stroke-width="2.3"/>
   ${markers.map(([s, m, c]) => `<path d="M${X(m.recall)} ${Y(m.presisi)}v-42" stroke="${c}"/><path transform="translate(${X(m.recall)} ${Y(m.presisi)})" d="M0 -6 6 0 0 6 -6 0Z" fill="${c}"/><text x="${X(m.recall)}" y="${Y(m.presisi) - 49}" text-anchor="middle">${s}</text>`).join('')}</svg>`;
}
const pct = (n) => num(n * 100) + '%';
const { siaga: S, waspada: W, split, cmp } = I;
const total = split.uji.hari_banjir;
