const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..', '_site');
const modern = path.join(root, 'themes-preview', 'modern');
const primaryUrl = 'https://laboratory-317.github.io/wireless-communication-lab/themes-preview/journal/index.html?lang=ru';
assert.deepEqual(fs.readdirSync(path.join(root, 'themes-preview')).sort(), ['journal', 'modern']);
let pages = 0, links = 0;
function walk(folder) {
  for (const item of fs.readdirSync(folder, {withFileTypes: true})) {
    const file = path.join(folder, item.name);
    assert(!/^cv(?:[.-]|$)/i.test(item.name), `CV published: ${file}`);
    if (item.isDirectory()) { walk(file); continue; }
    if (!item.name.endsWith('.html')) continue;
    const html = fs.readFileSync(file, 'utf8');
    pages++;
    if (html.includes('site-header')) {
      const homeLinks = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].filter(([, attributes, content]) =>
        /\bclass="[^"]*\bhome-wordmark\b/.test(attributes) || /^(?:Главная|Home)$/.test(content.trim()));
      assert(homeLinks.length >= 2, `Missing logo or Home link in ${file}`);
      for (const [, attributes] of homeLinks) {
        assert(/\bdata-primary-home\b/.test(attributes), `Missing protection from Quarto URL shortening in ${file}`);
        const href = attributes.match(/\bhref="([^"]*)"/)?.[1].replaceAll('&amp;', '&');
        assert.equal(href, primaryUrl, `Home link must use the permanent URL in ${file}`);
      }
    }
    assert(!/design-compare|data-(?:classic|modern|scientific)-design|href="[^"\n]*\bcv(?:[.-]|\/)/i.test(html), `Removed interface in ${file}`);
    const base = html.match(/<base href="([^"]+)"/)?.[1];
    const baseFolder = base ? path.resolve(path.dirname(file), base) : path.dirname(file);
    for (const [,ref] of html.matchAll(/(?:href|src)="([^"<>]+)"/g)) {
      if (/^(?:[a-z]+:|\/\/|#)/i.test(ref)) continue;
      const clean = decodeURIComponent(ref.replaceAll('&amp;', '&').split(/[?#]/)[0]);
      if (!clean) continue;
      const target = path.resolve(ref === base ? path.dirname(file) : baseFolder, clean);
      assert(target === root || target.startsWith(root + path.sep), `Link escapes site: ${ref}`);
      assert(fs.existsSync(target), `Missing target in ${path.relative(root,file)}: ${ref}`);
      links++;
    }
  }
}
walk(root);
for (const lang of ['ru', 'en']) {
  for (const name of ['index', 'people', 'research', 'publications']) {
    assert(fs.readFileSync(path.join(modern, lang, `${name}.html`), 'utf8').includes('site-header'));
  }
}
assert(!/"href"\s*:\s*"[^"\n]*\bcv[.-]/i.test(fs.readFileSync(path.join(modern, 'search.json'), 'utf8')), 'CV in search');
const entry = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert(entry.includes('themes-preview/journal/index.html?lang=ru'));
const primary = fs.readFileSync(path.join(root, 'themes-preview/journal/index.html'), 'utf8');
assert(primary.includes('https://laboratory-317.github.io/wireless-communication-lab/themes-preview/journal/index.html?lang=ru'));
assert(primary.includes('site-header') && primary.includes('home-page'));
assert(!/http-equiv="refresh"|location\.(?:replace|assign)\(/i.test(primary), 'Primary URL must render without a redirect');
console.log(`Checked ${pages} Modern HTML pages and ${links} local references; no CV or alternate designs.`);

// Check the published assets, not just the renderer: stale SVGs must fail validation.
for (const suffix of ['', '-en']) for (const theme of ['light', 'dark']) {
  for (const [name, marker] of [['wireless', 'edu-volume-full-surface'], ['access', 'edu-active edu-flow']]) {
    const file = path.join(modern, 'assets', 'research', `${name}${suffix}-${theme}.svg`);
    const svg = fs.readFileSync(file, 'utf8');
    assert(svg.includes(marker), `Outdated animated diagram: ${file}`);
    assert(svg.includes('@keyframes'), `Missing animation: ${file}`);
  }
}
