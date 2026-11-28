// Builds the downloadable book edition: the-antizionist-glossary.pdf (English).
// Run after build-site.mjs:  node scripts/build-pdf.mjs
// Needs Playwright with Chromium (not needed to view or publish the site).

import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve(import.meta.dirname, '..');
const read = name => readFileSync(resolve(root, name), 'utf8');
const strip = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const entries = JSON.parse(read('scripts/entries.json')).filter(e => e.lang === 'en');
const byFile = Object.fromEntries(entries.map(e => [e.file, e]));

// Order: the A–Z list as published, then the three historical surveys.
const order = [];
for (const [, href, label] of read('glossary.html').matchAll(/<li[^>]*>\s*<a[^>]*href="([a-z0-9-]+\.html)"[^>]*>([\s\S]*?)<\/a>/g)) {
  if (/\(see /i.test(label) || order.includes(href) || !byFile[href]) continue;
  order.push(href);
}
const surveys = ['anti-zionism-1880-1947.html', 'anti-zionism-1948-october-6-2023.html', 'antizionism-october-7-2023-present.html'];

function entryParts(file) {
  const html = read(file);
  const article = html.match(/<article\b[^>]*\bentry-main\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] || '';
  const body = [...article.matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/g)].map(m => m[0].replace(/<p\b[^>]*>/, '<p>')).join('\n');
  const list = id => {
    const block = html.match(new RegExp(`id="${id}"[\\s\\S]*?<\\/ul>`))?.[0] || '';
    return [...block.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(m => strip(m[1])).filter(Boolean);
  };
  return { body, references: list('references'), reading: list('recommended-reading') };
}

// Only the typefaces are borrowed from the site stylesheet, not its dark screen styles.
const fontFaces = (read('glossary-2026.css').match(/@font-face\s*\{[^}]*\}/g) || []).join('\n');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const anchor = file => file.replace('.html', '');
function chapter(file, part) {
  const e = byFile[file];
  const { body, references, reading } = entryParts(file);
  const listHtml = (title, items) => items.length ? `<section class="notes"><h3>${title}</h3><ol>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ol></section>` : '';
  return `<article class="entry" id="${anchor(file)}">
  <p class="kicker">${part}</p><h2>${esc(e.name)}</h2>
  <p class="meta">Last updated ${new Date(e.date + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</p>
  <figure><img src="${e.image}" alt=""></figure>
  <div class="text">${body}</div>
  ${listHtml('References', references)}${listHtml('Recommended Reading', reading)}
</article>`;
}

const home = read('index.html');
const quote = strip(home.match(/<p class="home-quote-text">([\s\S]*?)<\/p>/)?.[1] || '');
const intro = read('introduction.html');
const introMain = intro.slice(intro.indexOf('<main'), intro.indexOf('</main>'));
const introBody = [...introMain.matchAll(/<p(?![^>]*eyebrow)[^>]*>[\s\S]*?<\/p>/g)].map(m => m[0].replace(/<p\b[^>]*>/, '<p>')).join('\n');
const edition = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const BASE = 'https://kilejones-alt.github.io/TheAntizionistGlossary/';

const toc = (files) => files.map(f => `<li><a href="#${anchor(f)}">${esc(byFile[f].name)}</a></li>`).join('');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>The Antizionist Glossary</title>
<style>
${fontFaces}
:root { --az-display: "Bodoni Moda", serif; --az-serif: "Newsreader", Georgia, serif; --az-ui: "Hanken Grotesk", Arial, sans-serif; }
@page { size: 6in 9in; margin: .8in .7in .85in; }
@page :first { margin: 0; }
html, body { background: #fff !important; color: #141414 !important; margin: 0; }
body { font-family: var(--az-serif); font-size: 10.6pt; line-height: 1.55; font-optical-sizing: auto; }
h1, h2 { font-family: var(--az-display); font-weight: 400; text-transform: uppercase; letter-spacing: .03em; color: #0b0b0b; line-height: 1; }
.cover { width: 6in; height: 9in; background: #050505; color: #ecebe8; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; page-break-after: always; box-sizing: border-box; padding: .8in .6in; position: relative; }
.cover img { width: 1.6in; margin-bottom: .55in; }
.cover h1 { color: #ecebe8; font-size: 31pt; margin: 0; letter-spacing: .05em; line-height: 1.02; }
.cover .sub { font: 600 7.5pt var(--az-ui); letter-spacing: .34em; text-transform: uppercase; margin: 16pt 0 6pt; color: #dcdbd7; }
.cover .by { font: italic 12pt var(--az-serif); color: #a3a29e; margin: 0; }
.cover .edition { position: absolute; bottom: .55in; font: 600 6.5pt var(--az-ui); letter-spacing: .3em; text-transform: uppercase; color: #7d7c78; }
.cover:after { content: ""; position: absolute; inset: .28in; border: .5pt solid rgba(236,235,232,.22); }
.front { page-break-after: always; display: flex; flex-direction: column; justify-content: center; min-height: 7.2in; }
.front blockquote { font: italic 300 15pt/1.45 var(--az-serif); margin: 0 0 14pt; text-align: center; }
.front .who { font: 600 7pt var(--az-ui); letter-spacing: .3em; text-transform: uppercase; text-align: center; margin: 0; }
.front .whom { font: italic 9pt var(--az-serif); text-align: center; color: #555; margin: 4pt 0 0; }
.kicker { font: 600 6.5pt var(--az-ui); letter-spacing: .32em; text-transform: uppercase; color: #6b6b6b; margin: 0 0 12pt; text-align: center; }
.chapter-title { page-break-before: always; }
section.contents h2, .intro h2 { font-size: 24pt; text-align: center; margin: 0 0 22pt; }
.contents ol { list-style: none; padding: 0; margin: 0 0 18pt; columns: 1; }
.contents li { border-bottom: .4pt solid #d6d6d6; padding: 5pt 0; font-size: 11pt; }
.contents a { color: inherit; text-decoration: none; }
.contents h3 { font: 600 6.5pt var(--az-ui); letter-spacing: .3em; text-transform: uppercase; color: #6b6b6b; margin: 18pt 0 6pt; }
.intro, .entry { page-break-before: always; }
.entry h2 { font-size: 25pt; text-align: center; margin: 0; text-wrap: balance; }
.meta { font: italic 9pt var(--az-serif); color: #666; text-align: center; margin: 9pt 0 16pt; }
figure { margin: 0 auto 18pt; text-align: center; page-break-inside: avoid; }
figure img { max-width: 100%; max-height: 3.1in; object-fit: contain; }
.text p, .intro p { margin: 0 0 8pt; text-align: justify; hyphens: auto; orphans: 3; widows: 3; }
.text p:first-child { font-size: 11.6pt; }
.notes { margin-top: 16pt; border-top: .5pt solid #bdbdbd; padding-top: 8pt; }
.notes h3 { font: 600 6.5pt var(--az-ui); letter-spacing: .3em; text-transform: uppercase; color: #555; margin: 0 0 6pt; }
.notes ol { margin: 0; padding-left: 14pt; font-size: 8.2pt; line-height: 1.45; color: #333; }
.notes li { margin-bottom: 3pt; }
.colophon { page-break-before: always; font-size: 8.5pt; color: #444; display: flex; flex-direction: column; justify-content: flex-end; min-height: 7.2in; }
.colophon p { margin: 0 0 6pt; }
.part { page-break-before: always; min-height: 7.2in; display: flex; flex-direction: column; justify-content: center; text-align: center; }
.part h2 { font-size: 26pt; margin: 0; }
</style></head><body>
<section class="cover"><img src="inverted-world-logo-transparent-720.webp" alt=""><h1>The Antizionist<br>Glossary</h1><p class="sub">A Contemporary Guide</p><p class="by">by Kile Jones</p><p class="edition">Edition of ${edition}</p></section>
<section class="front"><blockquote>“${esc(quote.replace(/^[“"]|[”"]$/g, ''))}”</blockquote><p class="who">Natan Sharansky</p><p class="whom">Soviet dissident, Israeli politician, author</p></section>
<section class="contents"><h2>Contents</h2><ol><li><a href="#introduction">Introduction</a></li></ol><h3>Glossary A–Z</h3><ol>${toc(order)}</ol><h3>Historical Surveys</h3><ol>${toc(surveys)}</ol></section>
<section class="intro" id="introduction"><p class="kicker">Introduction</p><h2>Introduction</h2>${introBody}</section>
<section class="part"><p class="kicker">Part One</p><h2>Glossary A–Z</h2></section>
${order.map(f => chapter(f, 'Glossary Entry')).join('\n')}
<section class="part"><p class="kicker">Part Two</p><h2>Historical Surveys</h2></section>
${surveys.map(f => chapter(f, 'Historical Survey')).join('\n')}
<section class="colophon"><p><strong>The Antizionist Glossary: A Contemporary Guide</strong>, by Kile Jones. Edition of ${edition}.</p><p>The online edition, in English and Hebrew, is updated as entries are revised: ${BASE}</p><p>Set in Bodoni Moda, Newsreader and Hanken Grotesk.</p><p>© ${new Date().getFullYear()} Kile Jones. All rights reserved.</p></section>
</body></html>`;

const temp = resolve(root, '.pdf-build.html');
writeFileSync(temp, html);
// Serve the folder locally so the browser may re-encode the photographs.
const types = { '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer((req, res) => {
  const path = resolve(root, decodeURIComponent(new URL(req.url, 'http://x').pathname.slice(1)));
  if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
  try { res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }).end(readFileSync(path)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/.pdf-build.html`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
// Re-encode photographs as compressed greyscale JPEG so the book stays small.
await page.evaluate(async () => {
  for (const img of document.querySelectorAll('figure img, .cover img')) {
    await img.decode().catch(() => {});
    const scale = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale); canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    const cover = img.closest('.cover');
    ctx.fillStyle = cover ? '#050505' : '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!cover) ctx.filter = 'grayscale(1)';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    img.src = canvas.toDataURL('image/jpeg', 0.72);
    await img.decode().catch(() => {});
  }
});
await page.pdf({
  path: resolve(root, 'the-antizionist-glossary.pdf'), preferCSSPageSize: true, printBackground: true, outline: true, tagged: true,
  displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: '<div style="width:100%;text-align:center;font:7pt Georgia,serif;color:#777;"><span class="pageNumber"></span></div>',
});
await browser.close();
server.close();
rmSync(temp, { force: true });
console.log(`Built the-antizionist-glossary.pdf with ${order.length} entries and ${surveys.length} surveys.`);
