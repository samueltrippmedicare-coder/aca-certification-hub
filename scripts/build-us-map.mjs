/* =========================================================
   Builds the inline US state map in index.html.

   The map shapes come from the public-domain us-atlas dataset
   (U.S. Census Bureau cartographic boundaries, pre-projected to
   Albers USA). This script simplifies them and writes the <svg>
   between the US-MAP:START / US-MAP:END markers in index.html.
   Colors, labels and popups are applied at runtime by script.js.

   Only needed if the map shapes or callout layout change:
     mkdir /tmp/mapbuild && cd /tmp/mapbuild
     npm i us-atlas@3 topojson-client@3 topojson-simplify@3 d3-geo@3
     node /path/to/repo/scripts/build-us-map.mjs /path/to/repo/index.html
   ========================================================= */
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(process.cwd() + '/');
const { feature } = require('topojson-client');
const { presimplify, simplify, quantile } = require('topojson-simplify');
const { geoPath } = require('d3-geo');

const htmlPath = process.argv[2] || 'index.html';

const FIPS = {
  '01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA', '08': 'CO', '09': 'CT', '10': 'DE',
  '11': 'DC', '12': 'FL', '13': 'GA', '15': 'HI', '16': 'ID', '17': 'IL', '18': 'IN', '19': 'IA',
  '20': 'KS', '21': 'KY', '22': 'LA', '23': 'ME', '24': 'MD', '25': 'MA', '26': 'MI', '27': 'MN',
  '28': 'MS', '29': 'MO', '30': 'MT', '31': 'NE', '32': 'NV', '33': 'NH', '34': 'NJ', '35': 'NM',
  '36': 'NY', '37': 'NC', '38': 'ND', '39': 'OH', '40': 'OK', '41': 'OR', '42': 'PA', '44': 'RI',
  '45': 'SC', '46': 'SD', '47': 'TN', '48': 'TX', '49': 'UT', '50': 'VT', '51': 'VA', '53': 'WA',
  '54': 'WV', '55': 'WI', '56': 'WY'
};

// Label positions where the geometric centroid looks off
const LABEL_AT = { FL: [792, 524], LA: [565, 478], MI: [688, 196], ID: [197, 168], KY: [690, 318], CA: [62, 300], HI: [282, 590], AK: [110, 530] };
// Small states get a clickable callout box in a column to the right of the map
const CALLOUTS = ['VT', 'NH', 'MA', 'RI', 'CT', 'NJ', 'DE', 'MD', 'DC'];
const CALLOUT_X = 960, CALLOUT_Y0 = 118, CALLOUT_STEP = 30, BOX_W = 50, BOX_H = 22;

let topo = JSON.parse(fs.readFileSync(require.resolve('us-atlas/states-albers-10m.json'), 'utf8'));
topo = presimplify(topo);
topo = simplify(topo, quantile(topo, 0.2));

const path = geoPath().digits(1);
const esc = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const states = feature(topo, topo.objects.states).features
  .filter((f) => FIPS[f.id])
  .map((f) => ({ abbr: FIPS[f.id], name: f.properties.name, d: path(f), c: path.centroid(f) }))
  .sort((a, b) => a.name.localeCompare(b.name));

const I = '            ';
const out = [];
out.push(`${I}<svg id="us-map" class="us-map" viewBox="0 0 1020 610" role="group" aria-labelledby="map-title" aria-describedby="map-hint">`);
out.push(`${I}  <g class="map-states">`);
for (const s of states) {
  out.push(`${I}    <path class="map-state" data-abbr="${s.abbr}" data-name="${esc(s.name)}" tabindex="0" role="button" aria-label="${esc(s.name)}" d="${s.d}"/>`);
}
out.push(`${I}  </g>`);
out.push(`${I}  <g class="map-labels" aria-hidden="true">`);
for (const s of states) {
  if (CALLOUTS.includes(s.abbr)) continue;
  const [x, y] = LABEL_AT[s.abbr] || s.c;
  out.push(`${I}    <text data-abbr="${s.abbr}" x="${Math.round(x)}" y="${Math.round(y)}">${s.abbr}</text>`);
}
out.push(`${I}  </g>`);
out.push(`${I}  <g class="map-callouts" aria-hidden="true">`);
CALLOUTS.forEach((abbr, i) => {
  const s = states.find((t) => t.abbr === abbr);
  const [cx, cy] = s.c.map(Math.round);
  const by = CALLOUT_Y0 + i * CALLOUT_STEP;
  out.push(`${I}    <g class="map-callout" data-abbr="${abbr}">` +
    `<line x1="${cx}" y1="${cy}" x2="${CALLOUT_X}" y2="${by + BOX_H / 2}"/>` +
    `<rect x="${CALLOUT_X}" y="${by}" width="${BOX_W}" height="${BOX_H}" rx="4"/>` +
    `<text x="${CALLOUT_X + BOX_W / 2}" y="${by + BOX_H / 2}">${abbr}</text></g>`);
});
out.push(`${I}  </g>`);
out.push(`${I}</svg>`);

const html = fs.readFileSync(htmlPath, 'utf8');
const re = /(<!-- US-MAP:START[^>]*-->\n)[\s\S]*?(\s*<!-- US-MAP:END -->)/;
if (!re.test(html)) { throw new Error('US-MAP markers not found in ' + htmlPath); }
fs.writeFileSync(htmlPath, html.replace(re, (_, a, b) => a + out.join('\n') + b));
console.log(`Wrote ${states.length} states to ${htmlPath}`);
