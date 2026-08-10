import fs from 'node:fs';

const files = ['index.html', 'config.js', 'src/styles.css', 'src/app.js'];
const screens = [
  'renderHome',
  'renderGoals',
  'renderCalendar',
  'renderHabits',
  'renderFocus',
  'renderBlocker',
  'renderAlarms',
  'renderMemos',
  'renderSettings'
];
const removedPrototypeTerms = [
  ['DOH', 'WAJI'].join(''),
  ['도', '화지'].join(''),
  ['Paper', 'Moon'].join(' '),
  ['CEREAL', 'Magazine'].join(' '),
  ['render', 'Checkout'].join(''),
  ['render', 'Product'].join('')
];

for (const file of files) {
  if (!fs.existsSync(file)) throw new Error(`Missing ${file}`);
}

const source = files.map(file => fs.readFileSync(file, 'utf8')).join('\n');
for (const screen of screens) {
  if (!source.includes(screen)) throw new Error(`Missing self-management screen ${screen}`);
}
for (const term of removedPrototypeTerms) {
  if (source.includes(term)) throw new Error(`Legacy storefront content remains: ${term}`);
}

for (const feature of ['focusBlockedApps', 'renderFocusRecords', 'goalOptions', 'soundData', 'data-limit-mode', 'customAppForm', 'schedulesForDate', 'recurrenceEnd', 'handleGoogleCredential', 'requestAppUpdate']) {
  if (!source.includes(feature)) throw new Error(`Missing planned feature ${feature}`);
}

console.log('ONEULDO-only static app checks passed');
