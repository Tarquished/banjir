const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const palette = `.landscape {
  --mist:#f1fafb; --sky:#a8ddec; --cloud:#fff; --cloudDeep:#dce8ec;
  --summit:#6695b1; --ridge-shadow:#326584; --field:#add078; --hill:#539b88; --paddy:#bdda80
}
.landscape[data-sky="dry"] { --mist:#fff9e9; --sky:#b4dfef; --paddy:#e3ce74; --field:#adc369 }
.landscape[data-sky="medium"] { --mist:#edf7fb; --sky:#b6d6e6; --cloud:#89aebf; --cloudDeep:#6895ae; --summit:#6286a2; --paddy:#98c480; --field:#93c398 }
.landscape[data-sky="heavy"] { --mist:#edf4fc; --sky:#a7c4da; --cloud:#7395af; --cloudDeep:#577c9b; --summit:#607f9c; --ridge-shadow:#3f667c; --paddy:#85b797; --field:#8db591; --hill:#428788 }
`;
function artwork(level) {
  const sunny = level === 'dry' || level === 'light';
  const forest = (
    x,
    y,
    size,
    tone
  ) => `<g transform="translate(${x} ${y}) scale(${size})" fill="${tone}">
    <g><path d="M-1 0Q-2 -10 0 -23L1 0Z"/>
    <path d="M0 -16Q-9 -13 -6 -23Q-6 -30 0 -40Q7 -29 7 -22Q7 -16 0 -16Z"/>
    <path d="M0 -17Q-4 -17 -4 -24Q-3 -32 0 -38Z" fill="#f2ffd6" opacity=".23"/>
    <path d="M0 -10L-1 -29M0 -14L4 -21M0 -19L-3 -24" stroke="#174f51" stroke-width=".9" fill="none" opacity=".65"/></g></g>`;
  const house = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
    <path d="M-10 0V-10H12V0Z" fill="#ffe9bf"/>
    <path d="M5 0V-10L9 -16L14 -9V0Z" fill="#c5a77a"/>
    <path d="M-13 -8L-7 -16H9L5 -8Z" fill="#d3613d"/>
    <path d="M3 -8L9 -16L16 -8H13L9 -13L6 -8Z" fill="#863e2b"/>
    <path d="M-7 -6H-4V0H-7ZM-1 -6H2V-3H-1ZM9 -6H11V-3H9Z" fill="#3c6460"/>
    <path d="M-12 -8H5M-7 -16H10" fill="none" stroke="#a34631" stroke-width="1.3"/></g>`;
  const cloud = `<path d="M0 29C1 20 8 17 17 18C19 11 27 8 34 10C41 -4 63 -3 69 13C80 7 92 13 94 21C102 19 109 24 110 29Z"/>`;
  return `<svg class="landscape" viewBox="0 0 400 178" preserveAspectRatio="none" aria-hidden="true" data-sky="${level}">
    <defs>
      <linearGradient id="valleySky" x1="0" y1="0" x2="1" y2=".28">
        <stop stop-color="var(--mist)"/><stop offset=".29" stop-color="var(--mist)"/><stop offset=".88" stop-color="var(--sky)"/>
      </linearGradient>
      <linearGradient id="valleySlope" x2="0" y2="1">
        <stop stop-color="var(--summit)"/><stop offset="1" stop-color="#cae6d4"/>
      </linearGradient>
      <linearGradient id="valleyRiver" x2=".2" y2="1">
        <stop stop-color="#d7f3f3"/><stop offset="1" stop-color="#65c4ce"/>
      </linearGradient>
    </defs>
    <path fill="url(#valleySky)" d="M0 0H400V178H0Z"/>
    <path d="M0 168Q73 159 112 130C145 89 173 97 204 86Q225 77 274 76T400 42V178H0Z" fill="#fefbea" opacity=".34"/>
    ${sunny ? `<g fill="#ffb444"><circle cx="320" cy="43" r="42" opacity=".12"/><circle cx="320" cy="43" r="32" opacity=".2"/><circle cx="320" cy="43" r="22" fill="#ffbf50"/></g>` : ''}
    <g fill="#fff" opacity=".81" transform="translate(196 28) scale(.52)"><g class="cloudFar">${cloud}</g></g>

    ${
      !sunny
        ? `<g fill="var(--cloudDeep)" transform="translate(315 -6) scale(1.53)"><g class="cloudFar">${cloud}</g></g>
    <g fill="#fcffff" opacity=".58" transform="translate(196 22) scale(.87)">${cloud}</g>`
        : ''
    }
    <g fill="#fff" opacity=".65"><path d="M303 55q6-7 17-4 6-8 18-5 7-10 15-7 8 1 11 7 13-3 16 4 11 0 14 5Z"/><path d="M184 75h47q-7-5-18-3-3-4-13-2-9-1-16 5Z"/></g>
    <path d="M120 149L177 108 203 93 233 74 247 80 272 91 316 101 343 73 383 55 400 60V178H120Z" fill="#94c6cd" opacity=".73"/>
    <path d="M144 141Q195 123 208 109L246 92 264 78 275 77 288 60 301 57 315 61 333 82 366 92 400 91V178H144Z" fill="url(#valleySlope)"/>
    <path fill="#e2f3eb" opacity=".57" d="M211 111L246 92 264 78 275 77 288 60 301 57 286 71 278 85 264 89 260 95 246 97Z"/>
    <path fill="var(--ridge-shadow)" opacity=".54" d="M301 57L315 61 333 82 366 92 400 91V133L367 111 352 107 341 93 317 79 311 67 314 78 332 96 305 78 303 65 283 93 291 77Z"/>
    <path d="M175 116Q199 98 220 100T276 87L262 101Q214 110 175 116Z" fill="#ecfcfa" opacity=".56"/>
    <path d="M165 136Q184 102 233 107T304 94Q333 86 357 88Q380 82 400 65V153H165Z" fill="#438c91"/>
    <path d="M168 134Q228 99 270 107T328 102T400 85V164H160Z" fill="var(--hill)"/>
    <path d="M75 162Q160 136 187 117T264 117Q295 122 346 109L400 113V178H75Z" fill="#79ae86"/>
    <path d="M35 167Q130 151 183 128Q212 114 250 122Q280 131 341 118L400 111V178H35Z" fill="var(--field)"/>
    <g fill="none" stroke-linecap="round">
      <path d="M127 151Q194 123 217 125T272 130M147 151Q191 134 217 132T264 137M184 151Q225 136 237 142" stroke="#e4efab" stroke-width="3"/>
      <path d="M97 158Q189 129 215 129T267 134M163 151Q204 135 227 136" stroke="#649c62" stroke-width="1.4"/>
    </g>
    <path d="M196 178Q241 160 259 159C285 157 312 152 282 144S256 132 284 128C299 126 291 126 276 122Q309 126 284 130C270 133 250 136 292 142C345 151 310 160 278 164Q239 171 242 178Z" fill="url(#valleyRiver)"/>
    <g class="glints" fill="none" stroke="#fff" opacity=".88" stroke-linecap="round"><path d="M274 160l15-3m-44 10 11-3m40-17 6 2M264 136l7 1"/></g>

    ${sunny ? '<path d="M222 57q4 -2 7 2 2 -5 7 -5M207 66q3 -1 5 2 2 -4 5 -4M241 49q3 -1 5 2 2 -4 5 -4" stroke="#386273" stroke-linecap="round" stroke-width="1.4" fill="none"/>' : ''}
    ${forest(345, 125, 0.81, '#266967')}
    ${forest(337, 126, 0.64, '#398074')}
    ${house(318, 128, 1.02, -1)}${house(355, 126, 1)}${house(374, 128, 0.73, -1)}
    <path d="M271 178Q306 168 325 147Q350 118 400 125V178Z" fill="#57976e"/>
    <path d="M276 178Q328 147 378 146T412 142V178Z" fill="#2d7a62"/>
    <path d="M315 160Q347 130 408 136M306 172Q341 151 394 155" stroke="#b7cf77" stroke-width="2.5" fill="none"/>
    ${forest(389, 148, 1.53, '#164f4b')}${forest(371, 154, 0.91, '#296752')}
    <path d="M0 157Q70 143 142 142T248 154Q194 168 172 178H0Z" fill="#76ae7f"/>
    <path d="M0 157Q61 158 111 150T224 151Q206 163 144 161T29 173H0Z" fill="var(--paddy)"/>
    <path d="M0 174Q54 161 100 164T204 163L161 178H0Z" fill="#458963"/>
    <path d="M0 174Q42 164 95 165T166 167M0 159Q76 159 115 152T203 150" fill="none" stroke="#d9e495" stroke-width="2"/>
    ${forest(177, 150, 0.68, '#3d8166')}${forest(162, 153, 0.5, '#2b6c57')}
    <path d="M322 178Q333 158 350 163Q361 149 373 161Q388 143 400 154V178Z" fill="#175f55"/>
    <g stroke-linecap="round">
      <path d="M270 154Q289 139 309 145" fill="none" stroke="#704f35" stroke-width="3.1"/>
      <path d="M269 148Q289 135 308 139M273 146v5M280 143v4M288 140v5M297 139v5M306 139v5" fill="none" stroke="#996445" stroke-width="1.55"/>
    </g>
    <path d="M300 178Q325 153 367 149T400 133V178Z" fill="#216f5d"/>
    <path d="M320 178Q346 151 400 157V178Z" fill="#16534f"/>
    <path d="M355 178q-1-9-7-12 8 2 11 8 0-11 6-16-3 9-1 20M330 178q-3-6-7-6 6 0 8 3 0-4 3-6l-1 9" fill="#55a481"/>
    <path d="M0 178v-14q50-6 84-4 39-2 59 5-52-5-80 13Z" fill="#539977"/>
    <path d="M0 166q46-10 90 0-38-1-56 12H0Z" fill="#337a64"/>
  </svg>`;
}

async function build() {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    for (const level of ['dry', 'light', 'medium', 'heavy']) {
      const image = await page.evaluate(
        async ({ svg, css }) => {
          const source = svg
            .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="534" ')
            .replace('<defs>', '<style>' + css + '</style><defs>');
          const img = new Image();
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
          await img.decode();
          const canvas = Object.assign(document.createElement('canvas'), {
            width: 1200,
            height: 534,
          });
          canvas.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0);
          return canvas.toDataURL('image/webp', 0.93).split(',')[1];
        },
        { svg: artwork(level), css: palette }
      );
      fs.writeFileSync(path.join(__dirname, '..', level + '.webp'), Buffer.from(image, 'base64'));
    }
  } finally {
    await browser.close();
  }
}
build().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
