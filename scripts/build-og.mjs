// Makes the 1200×630 preview cards shown when a page is shared (og/*.jpg).
// Run after build-site.mjs:  node scripts/build-og.mjs
// Needs Playwright with Chromium (not needed to view or publish the site).

import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve(import.meta.dirname, '..');
const entries = JSON.parse(readFileSync(resolve(root, 'scripts/entries.json'), 'utf8'));
mkdirSync(resolve(root, 'og'), { recursive: true });

const SITE = { en: 'The Antizionist Glossary', he: 'הגלוסר האנטי־ציוני' };
const BY = { en: 'by Kile Jones', he: 'מאת קייל ג׳ונס' };
const KIND = { en: 'Glossary Entry', he: 'ערך בגלוסר' };
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const PAGES = [
  { slug: 'home', en: 'The Antizionist Glossary', he: 'הגלוסר האנטי־ציוני', kind: { en: 'A Contemporary Guide', he: 'מדריך עכשווי' } },
  { slug: 'glossary', en: 'Glossary A–Z', he: 'גלוסר א–ת' },
  { slug: 'introduction', en: 'Introduction', he: 'מבוא' },
  { slug: 'about', en: 'About the Author', he: 'אודות המחבר' },
  { slug: 'resources', en: 'Organizations & Resources', he: 'ארגונים ומשאבים' },
  { slug: 'detector-app', en: 'Antizionism Detector', he: 'גלאי האנטי־ציונות' },
  { slug: 'educational-resources', en: 'Educational Resources', he: 'משאבים חינוכיים' },
  { slug: 'image-credits', en: 'Image Credits', he: 'קרדיט לתמונות' },
];

function card({ lang, title, kind, image }) {
  const he = lang === 'he';
  const size = title.length > 34 ? 58 : title.length > 22 ? 70 : title.length > 14 ? 86 : 104;
  return `<!doctype html><html lang="${lang}" dir="${he ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">
<link rel="stylesheet" href="glossary-2026.css"><style>
html,body{margin:0;width:1200px;height:630px;background:#050505;overflow:hidden}
.c{position:relative;width:1200px;height:630px;display:grid;grid-template-columns:${image ? '1fr 470px' : '1fr'};}
.t{padding:64px 72px;display:flex;flex-direction:column;justify-content:space-between;${image ? '' : 'align-items:center;text-align:center;'}}
.k{font:600 15px/1 var(--az-ui);letter-spacing:${he ? '.04em' : '.32em'};text-transform:uppercase;color:#a3a29e;display:flex;gap:16px;align-items:center}
.k:before{content:"";width:40px;height:1px;background:rgba(236,235,232,.35)}
h1{margin:0;font-family:var(--az-display);font-weight:${he ? 500 : 400};font-size:${size}px;line-height:${he ? 1.1 : .98};letter-spacing:${he ? 0 : '.03em'};text-transform:uppercase;color:#ecebe8;text-wrap:balance}
.b{display:flex;justify-content:space-between;align-items:flex-end;width:100%;font:${he ? "" : "italic "}22px var(--az-serif);color:#a3a29e}
.b span:last-child{font:600 14px var(--az-ui);font-style:normal;letter-spacing:${he ? '.02em' : '.28em'};text-transform:uppercase}
.i{position:relative;overflow:hidden}
.i img{width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.06) brightness(.9)}
.i:after{content:"";position:absolute;inset:0;background:linear-gradient(${he ? '270deg' : '90deg'},#050505 0%,rgba(5,5,5,.2) 30%,rgba(5,5,5,0) 60%)}
.rule{position:absolute;inset:22px;border:1px solid rgba(236,235,232,.14);pointer-events:none}
</style></head><body><div class="c"><div class="t"><div class="k">${esc(kind)}</div><h1>${esc(title)}</h1><div class="b"><span>${BY[lang]}</span><span>${SITE[lang]}</span></div></div>${image ? `<div class="i"><img src="${esc(image)}"></div>` : ''}<div class="rule"></div></div></body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const temp = resolve(root, '.og-card.html');
async function shoot(html, out) {
  writeFileSync(temp, html);
  await page.goto(pathToFileURL(temp).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(root, 'og', out), type: 'jpeg', quality: 84 });
}
for (const e of entries) {
  await shoot(card({ lang: e.lang, title: e.name, kind: KIND[e.lang], image: e.image }), `${e.slug}${e.lang === 'he' ? '-he' : ''}.jpg`);
}
for (const p of PAGES) {
  for (const lang of ['en', 'he']) {
    const image = p.slug === 'home' || p.slug === 'introduction' ? 'inverted-world-logo-transparent-720.webp' : p.slug === 'about' ? 'kile-jones-headshot-20261118-720.webp' : '';
    await shoot(card({ lang, title: p[lang], kind: p.kind?.[lang] || SITE[lang], image }), `${p.slug}${lang === 'he' ? '-he' : ''}.jpg`);
  }
}
await browser.close();
rmSync(temp, { force: true });
console.log(`Made ${entries.length + PAGES.length * 2} preview cards in og/.`);
