// Applies the shared page structure to every glossary page, English and Hebrew.
// Run after editing any entry:  node scripts/build-site.mjs
//
// It is safe to run repeatedly. It only rewrites blocks it owns:
//  - the <head> block between <!-- az:seo:start --> and <!-- az:seo:end -->
//  - the entry heading line (kicker, "Last updated", reading time)
//  - the block after each entry between <!-- az:after:start --> and <!-- az:after:end -->
//  - the font/stylesheet links, language-link attributes and the music control
// The entry text inside <article class="entry-main"> is never changed: the
// Antizionism Detector app reads its first paragraph.

import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
const BASE = 'https://kilejones-alt.github.io/TheAntizionistGlossary/';
const CSS_VERSION = '2026d';
const today = new Date().toISOString().slice(0, 10);

const L = {
  en: {
    site: 'The Antizionist Glossary', subtitle: 'A Contemporary Guide', author: 'Kile Jones', authorCite: 'Jones, Kile', authorApa: 'Jones, K.',
    entry: 'Glossary Entry', survey: 'Historical Survey', updated: 'Last updated', read: n => `${n} min read`,
    related: 'Related Terms', cite: 'How to Cite This Entry', copy: 'Copy', copied: 'Copied',
    home: 'Home', glossary: 'Glossary A–Z', sep: ' — ', pdf: 'PDF Edition', music: 'Music',
  },
  he: {
    site: 'הגלוסר האנטי־ציוני', subtitle: 'מדריך עכשווי', author: 'קייל ג׳ונס', authorCite: 'ג׳ונס, קייל', authorApa: 'ג׳ונס, ק׳',
    entry: 'ערך בגלוסר', survey: 'סקירה היסטורית', updated: 'עודכן לאחרונה', read: n => `${n} דקות קריאה`,
    related: 'מונחים קשורים', cite: 'איך לצטט ערך זה', copy: 'העתקה', copied: 'הועתק',
    home: 'דף הבית', glossary: 'הגלוסר א–ת', sep: ' — ', pdf: 'מהדורת PDF', music: 'מוזיקה',
  },
};

// Three related entries for each entry (English slugs; Hebrew pages use the -he twin).
const RELATED = {
  'anti-zionism': ['zionism', 'anti-zionism-1880-1947', 'zionism-is-racism'],
  'anti-zionism-1880-1947': ['anti-zionism', 'anti-zionism-1948-october-6-2023', 'zionism'],
  'anti-zionism-1948-october-6-2023': ['anti-zionism-1880-1947', 'antizionism-october-7-2023-present', 'zionism-is-racism'],
  'antizionism-october-7-2023-present': ['anti-zionism-1948-october-6-2023', 'globalize-the-intifada', 'stop-the-genocide'],
  'apartheid': ['apartheid-wall', 'settler-colonialism', 'boycott-divestment-sanctions'],
  'apartheid-wall': ['apartheid', 'open-air-prison', 'end-the-occupation'],
  'blood-on-your-hands': ['child-killers', 'butcher-of-gaza', 'stop-the-genocide'],
  'boycott-divestment-sanctions': ['apartheid', 'pinkwashing', 'end-the-occupation'],
  'butcher-of-gaza': ['child-killers', 'blood-on-your-hands', 'stop-the-genocide'],
  'by-any-means-necessary': ['globalize-the-intifada', 'from-the-river-to-the-sea', 'free-palestine'],
  'child-killers': ['blood-on-your-hands', 'butcher-of-gaza', 'collective-punishment'],
  'collective-punishment': ['end-the-blockade', 'open-air-prison', 'stop-the-genocide'],
  'end-the-blockade': ['open-air-prison', 'collective-punishment', 'end-the-occupation'],
  'end-the-occupation': ['settler-colonialism', 'apartheid-wall', 'free-palestine'],
  'ethnostate': ['jewish-supremacy', 'apartheid', 'zionism-is-racism'],
  'free-palestine': ['from-the-river-to-the-sea', 'end-the-occupation', 'by-any-means-necessary'],
  'from-the-river-to-the-sea': ['free-palestine', 'globalize-the-intifada', 'zionist-entity'],
  'globalize-the-intifada': ['by-any-means-necessary', 'from-the-river-to-the-sea', 'antizionism-october-7-2023-present'],
  'hasbara': ['pinkwashing', 'zionist-entity', 'imperial-state'],
  'imperial-state': ['settler-colonialism', 'nazi-state', 'hasbara'],
  'jewish-supremacy': ['ethnostate', 'zio-zionazi', 'zionism-is-racism'],
  'nazi-state': ['zio-zionazi', 'stop-the-genocide', 'jewish-supremacy'],
  'open-air-prison': ['end-the-blockade', 'apartheid-wall', 'collective-punishment'],
  'pinkwashing': ['hasbara', 'boycott-divestment-sanctions', 'apartheid'],
  'settler-colonialism': ['imperial-state', 'end-the-occupation', 'apartheid'],
  'stop-the-genocide': ['child-killers', 'nazi-state', 'collective-punishment'],
  'zio-zionazi': ['nazi-state', 'jewish-supremacy', 'zionist-entity'],
  'zionism': ['anti-zionism', 'zionism-is-racism', 'zionist-entity'],
  'zionism-is-racism': ['zionism', 'apartheid', 'ethnostate'],
  'zionist-entity': ['zionism', 'from-the-river-to-the-sea', 'zio-zionazi'],
};
const SURVEYS = new Set(['anti-zionism-1880-1947', 'anti-zionism-1948-october-6-2023', 'antizionism-october-7-2023-present']);
const ENGLISH_NAMES = {
  'anti-zionism-1880-1947': 'Antizionism, 1880–1947',
  'anti-zionism-1948-october-6-2023': 'Antizionism, 1948–October 6, 2023',
  'antizionism-october-7-2023-present': 'Antizionism, October 7, 2023–Present',
};
// Pages that get the shared head, styles and navigation treatment (besides entries).
const GENERAL_PAGES = ['index', 'glossary', 'introduction', 'about', 'resources', 'detector-app', 'educational-resources', 'image-credits'];

const read = name => readFileSync(resolve(root, name), 'utf8');
const strip = html => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const esc = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = text => text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const langOf = html => (html.match(/<html\b[^>]*\blang="([a-z]+)/i)?.[1] || 'en').startsWith('he') ? 'he' : 'en';
const slugOf = file => file.replace(/\.html$/, '').replace(/-he$/, '');
const fileFor = (slug, lang) => `${slug}${lang === 'he' ? '-he' : ''}.html`;

function articleHtml(html) {
  return html.match(/<article\b[^>]*\bentry-main\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] || '';
}
function articleText(html) { return strip(articleHtml(html)); }
function firstParagraph(html) {
  const p = articleHtml(html).match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
  return p ? strip(p[1]) : '';
}
function truncate(text, max = 158) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\s]+$/, '') + '…';
}

// Names from the A–Z pages, so titles match what readers see in the index.
function namesFrom(file) {
  const names = {};
  for (const [, href, label] of read(file).matchAll(/<li[^>]*>\s*<a[^>]*href="([a-z0-9-]+\.html)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const text = unesc(strip(label));
    if (/\(see /i.test(text)) continue;
    const slug = slugOf(href);
    if (!names[slug]) names[slug] = text;
  }
  return names;
}
const NAMES = { en: { ...namesFrom('glossary.html'), ...ENGLISH_NAMES }, he: namesFrom('glossary-he.html') };
NAMES.he['stop-the-genocide'] = NAMES.he['stop-the-genocide'] || 'עצרו את רצח העם';
NAMES.he['nazi-state'] = NAMES.he['nazi-state'] || 'מדינה נאצית';
function nameFor(slug, lang, html) {
  if (NAMES[lang][slug]) return NAMES[lang][slug];
  const h1 = html ? unesc(strip(html.match(/<h1\b[\s\S]*?<\/h1>/i)?.[0] || '')) : slug;
  return h1;
}

// "Last updated": the date the entry text last changed in the site's history.
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
function lastTextChange(file, html) {
  const current = articleText(html);
  let commits = [];
  try { commits = git(['log', '--format=%H %cs', '--', file]).trim().split('\n').filter(Boolean).map(line => line.split(' ')); } catch {}
  if (!commits.length) return today;
  try { if (articleText(git(['show', `HEAD:${file}`])) !== current) return today; } catch { return today; }
  let date = commits[0][1];
  for (const [hash, day] of commits) {
    let text;
    try { text = articleText(git(['show', `${hash}:${file}`])); } catch { break; }
    if (text !== current) break;
    date = day;
  }
  return date;
}

function formatDate(iso, lang, style = 'long') {
  const date = new Date(`${iso}T12:00:00Z`);
  if (lang === 'he') return date.toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  if (style === 'mla') {
    const month = date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    return `${date.getUTCDate()} ${month}${month === 'May' ? '' : '.'} ${date.getUTCFullYear()}`.replace('Sep.', 'Sept.');
  }
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function entryImage(html) {
  const img = html.match(/<figure\b[^>]*\bentry-image\b[^>]*>[\s\S]*?<img\b([^>]*)>/i)?.[1] || '';
  const src = img.match(/\bsrc="([^"]+)"/)?.[1] || '';
  const srcset = img.match(/\bsrcset="([^"]+)"/)?.[1] || '';
  const small = srcset.split(',').map(s => s.trim().split(/\s+/)).sort((a, b) => parseInt(a[1]) - parseInt(b[1]))[0]?.[0];
  const alt = unesc(img.match(/\balt="([^"]*)"/)?.[1] || '');
  return { src, small: small || src, alt };
}

function citations(lang, name, iso, url) {
  const t = L[lang];
  if (lang === 'he') {
    const d = formatDate(iso, 'he');
    return [
      ['Chicago', `${t.authorCite}. ״${esc(name)}״. בתוך <i>${t.site}: ${t.subtitle}</i>. עודכן לאחרונה ${d}. ${url}.`],
      ['MLA', `${t.authorCite}. ״${esc(name)}״. <i>${t.site}</i>, ${d}, ${url}.`],
      ['APA', `${t.authorApa} (${iso.slice(0, 4)}, ${d.replace(/ \d{4}$/, '')}). ${esc(name)}. בתוך <i>${t.site}</i>. ${url}`],
    ];
  }
  const long = formatDate(iso, 'en');
  const [month, dayYear] = [long.split(' ')[0], long.split(' ').slice(1).join(' ')];
  return [
    ['Chicago', `${t.authorCite}. “${esc(name)}.” In <i>${t.site}: ${t.subtitle}</i>. Last modified ${long}. ${url}.`],
    ['MLA', `${t.authorCite}. “${esc(name)}.” <i>${t.site}: ${t.subtitle}</i>, ${formatDate(iso, 'en', 'mla')}, ${url}.`],
    ['APA', `${t.authorApa} (${iso.slice(0, 4)}, ${month} ${dayYear.split(',')[0]}). ${esc(name)}. In <i>The Antizionist glossary: A contemporary guide</i>. ${url}`],
  ];
}

function seoBlock({ lang, title, description, url, image, imageAlt, type, modified, jsonld }) {
  const t = L[lang];
  const tags = [
    `<meta name="description" content="${esc(description)}"/>`,
    `<meta name="author" content="${esc(t.author)}"/>`,
    `<meta property="og:site_name" content="${esc(t.site)}"/>`,
    `<meta property="og:type" content="${type}"/>`,
    `<meta property="og:title" content="${esc(title)}"/>`,
    `<meta property="og:description" content="${esc(description)}"/>`,
    `<meta property="og:url" content="${url}"/>`,
    `<meta property="og:locale" content="${lang === 'he' ? 'he_IL' : 'en_US'}"/>`,
    `<meta property="og:image" content="${image}"/>`,
    `<meta property="og:image:width" content="1200"/>`,
    `<meta property="og:image:height" content="630"/>`,
    `<meta property="og:image:alt" content="${esc(imageAlt)}"/>`,
    modified ? `<meta property="article:modified_time" content="${modified}"/>` : '',
    `<meta name="twitter:card" content="summary_large_image"/>`,
    `<meta name="twitter:title" content="${esc(title)}"/>`,
    `<meta name="twitter:description" content="${esc(description)}"/>`,
    `<meta name="twitter:image" content="${image}"/>`,
    `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean);
  return `<!-- az:seo:start -->\n${tags.join('\n')}\n<!-- az:seo:end -->`;
}

function applyHead(html, block, { lang, title }) {
  html = html.replace(/\n?<!-- az:seo:start -->[\s\S]*?<!-- az:seo:end -->/g, '');
  html = html.replace(/<meta\b(?=[^>]*\b(?:name="(?:description|author|twitter:[^"]*)"|property="(?:og|article):[^"]*"))[^>]*>\s*/gi, '');
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/gi, '');
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(title)}</title>`);
  html = html.replace(/<\/title>/i, `</title>\n${block}`);

  // Fonts and the design layer load last so they take precedence.
  html = html.replace(/<link rel="stylesheet" href="glossary-2026\.css[^"]*"\/>\s*/g, '');
  html = html.replace(/<link rel="preload" href="fonts\/[^"]+"[^>]*>\s*/g, '');
  const fonts = lang === 'he'
    ? ['frank-ruhl-libre-hebrew-wght-normal.woff2']
    : ['bodoni-moda-latin-opsz-normal.woff2', 'newsreader-latin-opsz-normal.woff2'];
  const preload = fonts.map(f => `<link rel="preload" href="fonts/${f}" as="font" type="font/woff2" crossorigin/>`).join('\n');
  const design = `${preload}\n<link rel="stylesheet" href="glossary-2026.css?v=${CSS_VERSION}"/>`;
  if (/<link[^>]*glossary-site\.css[^>]*>/.test(html)) html = html.replace(/(<link[^>]*glossary-site\.css[^>]*>)/, `$1\n${design}`);
  else html = html.replace(/<\/head>/i, `${design}\n</head>`);
  return html;
}

function applyNavigation(html, lang, isHome) {
  // Language links: mark their language for screen readers and for layout.
  html = html.replace(/<a class="site-link-gold( lang-switch)?" href="([^"]+)"( lang="[a-z]+" hreflang="[a-z]+")?>(עברית|English)<\/a>/g,
    (_, _c, href, _l, label) => {
      const target = label === 'English' ? 'en' : 'he';
      return `<a class="site-link-gold lang-switch" href="${href}" lang="${target}" hreflang="${target}">${label}</a>`;
    });
  // Music lives only on the home page, in its footer.
  html = html.replace(/<span class="nav-divider">\|<\/span>\s*<button[^>]*\bmusic-toggle\b[^>]*>[\s\S]*?<\/button>/g, '');
  html = html.replace(/<button[^>]*\bmusic-toggle\b[^>]*>[\s\S]*?<\/button>\s*<span class="nav-divider">\|<\/span>/g, '');
  html = html.replace(/\n?<footer class="home-footer">[\s\S]*?<\/footer>/g, '');
  if (isHome) {
    const t = L[lang];
    const footer = `<footer class="home-footer"><a class="home-footer-link" href="the-antizionist-glossary.pdf" download>${t.pdf}</a><span aria-hidden="true">·</span><button aria-pressed="false" class="music-toggle home-sound" id="music-toggle" type="button">${t.music}</button></footer>`;
    html = html.replace(/<\/main>/, `</main>\n${footer}`);
    // A skip link for keyboard users, matching the interior pages.
    if (!/class="skip-link/.test(html)) {
      html = html.replace(/(<body\b[^>]*>)/, `$1<a class="skip-link site-link-gold" href="#main-content">${lang === 'he' ? 'דילוג לתוכן' : 'Skip to content'}</a>`);
      html = html.replace(/<main aria-label="([^"]*)" class="home-stage">/, '<main aria-label="$1" class="home-stage" id="main-content">');
    }
  }
  // Mark the current page in the navigation.
  html = html.replace(/ aria-current="page"/g, '');
  return html;
}

function applyFooterPdf(html, lang) {
  const t = L[lang];
  html = html.replace(/ · <a class="site-link-gold pdf-link"[^>]*>[^<]*<\/a>/g, '');
  return html.replace(/(<footer class="gallery-footer"><p>[\s\S]*?)(<\/p>)/, `$1 · <a class="site-link-gold pdf-link" href="the-antizionist-glossary.pdf" download>${t.pdf}</a>$2`);
}

function tidy(html) {
  html = html.replace(/<script defer src="gallery-motion\.js[^"]*"><\/script>/g, '');
  html = html.replace(/(<script defer src="glossary-site\.js[^"]*"><\/script>)/, `$1<script defer src="gallery-motion.js?v=${CSS_VERSION}"></script>`);
  // Inline handlers are blocked by the page's security policy; drop them.
  html = html.replace(/\s+onerror="[^"]*"/g, '');
  html = html.replace(/src="inverted-world-logo-transparent\.png\?v=\d+"/g, 'src="inverted-world-logo-transparent-720.webp" srcset="inverted-world-logo-transparent-480.webp 480w, inverted-world-logo-transparent-720.webp 720w" sizes="(max-width: 760px) 60vw, 440px"');
  return html;
}

const files = readdirSync(root).filter(f => f.endsWith('.html'));
const entries = files.filter(f => /<body\b[^>]*\bentry-page\b/.test(read(f)));
const info = {};
for (const file of entries) {
  const html = read(file);
  const lang = langOf(html);
  const slug = slugOf(file);
  const name = nameFor(slug, lang, html);
  info[file] = { file, lang, slug, name, image: entryImage(html), date: lastTextChange(file, html), words: articleText(html).split(' ').length, first: firstParagraph(html) };
}

const dates = {};
for (const file of entries) {
  const { lang, slug, name, image, date, words, first } = info[file];
  const t = L[lang];
  const url = BASE + file;
  let html = read(file);

  const minutes = Math.max(1, Math.round(words / (lang === 'he' ? 190 : 230)));
  const kicker = SURVEYS.has(slug) ? t.survey : t.entry;
  html = html.replace(/<p class="entry-kicker">[\s\S]*?<\/p>/g, '').replace(/<p class="entry-meta">[\s\S]*?<\/p>/g, '');
  html = html.replace(/(<header\b[^>]*\bentry-opening\b[^>]*>)([\s\S]*?<\/h1>)/,
    `$1<p class="entry-kicker">${kicker}</p>$2<p class="entry-meta"><span>${t.updated} <time datetime="${date}">${formatDate(date, lang)}</time></span><span class="entry-meta-dot" aria-hidden="true">·</span><span>${t.read(minutes)}</span></p>`);

  const related = (RELATED[slug] || []).map(other => {
    const target = info[fileFor(other, lang)];
    if (!target) return '';
    const label = esc(target.name);
    return `<li><a class="related-card" href="${target.file}"><span class="related-media"><img alt="" decoding="async" loading="lazy" src="${target.image.small}" width="480" height="480"/></span><span class="related-name">${label}</span></a></li>`;
  }).filter(Boolean).join('');

  const cites = citations(lang, name, date, url);
  const citeId = 'cite-' + slug;
  const formats = cites.map(([style, text], i) =>
    `<div class="cite-format" id="${citeId}-${style.toLowerCase()}" role="tabpanel" aria-labelledby="${citeId}-tab-${style.toLowerCase()}" data-style="${style}"><p class="cite-label">${style}</p><p class="cite-text" data-cite-text="">${text}</p></div>`).join('');
  const tabs = cites.map(([style], i) =>
    `<button class="cite-tab" id="${citeId}-tab-${style.toLowerCase()}" role="tab" type="button" aria-controls="${citeId}-${style.toLowerCase()}" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ''}>${style}</button>`).join('');

  const after = `<!-- az:after:start --><section class="entry-after">` +
    (related ? `<section class="related-terms" aria-labelledby="related-heading"><h2 class="entry-after-heading" id="related-heading">${t.related}</h2><ul class="related-list">${related}</ul></section>` : '') +
    `<section class="cite-box" aria-labelledby="${citeId}-heading" data-cite-box=""><div class="cite-head"><h2 class="entry-after-heading" id="${citeId}-heading">${t.cite}</h2><div class="cite-tabs" role="tablist" aria-label="${t.cite}" hidden>${tabs}</div></div>${formats}<button class="cite-copy" type="button" hidden data-copied="${t.copied}">${t.copy}</button></section>` +
    `</section><!-- az:after:end -->`;
  html = html.replace(/<!-- az:after:start -->[\s\S]*?<!-- az:after:end -->/g, '');
  html = html.replace(/(<section class="entry-layout">[\s\S]*?<\/aside>\s*<\/section>)/, `$1${after}`);

  const title = `${name}${t.sep}${t.site}`;
  const description = truncate(first);
  const og = `${BASE}og/${slug}${lang === 'he' ? '-he' : ''}.jpg`;
  const jsonld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article', '@id': url + '#entry', headline: name, name, description, inLanguage: lang,
        url, mainEntityOfPage: url, image: og, dateModified: date, wordCount: words,
        author: { '@type': 'Person', name: L.en.author, url: 'https://kilejones.com/' },
        publisher: { '@type': 'Person', name: L.en.author, url: 'https://kilejones.com/' },
        isPartOf: { '@type': 'WebSite', name: t.site, url: BASE + (lang === 'he' ? 'index-he.html' : 'index.html') },
        about: { '@type': 'DefinedTerm', name, inDefinedTermSet: BASE + (lang === 'he' ? 'glossary-he.html' : 'glossary.html') },
      },
      {
        '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: t.home, item: BASE + (lang === 'he' ? 'index-he.html' : 'index.html') },
          { '@type': 'ListItem', position: 2, name: t.glossary, item: BASE + (lang === 'he' ? 'glossary-he.html' : 'glossary.html') },
          { '@type': 'ListItem', position: 3, name, item: url },
        ],
      },
    ],
  };
  html = applyHead(html, seoBlock({ lang, title, description, url, image: og, imageAlt: image.alt || name, type: 'article', modified: date, jsonld }), { lang, title });
  html = applyNavigation(html, lang, false);
  html = applyFooterPdf(html, lang);
  html = tidy(html);
  writeFileSync(resolve(root, file), html);
  dates[file] = date;
}

for (const page of GENERAL_PAGES) {
  for (const lang of ['en', 'he']) {
    const file = fileFor(page, lang);
    if (!existsSync(resolve(root, file))) continue;
    let html = read(file);
    const t = L[lang];
    const url = BASE + file;
    const existingTitle = unesc(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || t.site).replace(/\s*[·—]\s*.*$/, '').trim();
    const title = page === 'index' ? `${t.site}${t.sep}${t.subtitle}` : `${existingTitle}${t.sep}${t.site}`;
    const description = unesc(html.match(/<meta\b[^>]*name="description"[^>]*content="([^"]*)"/i)?.[1] || html.match(/<meta\b[^>]*content="([^"]*)"[^>]*name="description"/i)?.[1] || '') ||
      (lang === 'he' ? 'מדריך עכשווי ומבוסס מקורות למונחים, סיסמאות והאשמות בשיח האנטי־ציוני.' : 'A sourced contemporary guide to antizionist vocabulary, its origins, implications, and use.');
    const og = `${BASE}og/${page === 'index' ? 'home' : page}${lang === 'he' ? '-he' : ''}.jpg`;
    const graph = [{ '@type': page === 'glossary' ? 'DefinedTermSet' : 'WebPage', '@id': url, name: page === 'index' ? t.site : existingTitle, url, inLanguage: lang, description,
      author: { '@type': 'Person', name: L.en.author, url: 'https://kilejones.com/' } }];
    if (page === 'index') graph.push({ '@type': 'WebSite', name: t.site, alternateName: t.subtitle, url, inLanguage: lang, author: { '@type': 'Person', name: L.en.author, url: 'https://kilejones.com/' } });
    if (page === 'glossary') graph[0].hasDefinedTerm = entries.filter(f => info[f].lang === lang).map(f => ({ '@type': 'DefinedTerm', name: info[f].name, url: BASE + f }));
    html = applyHead(html, seoBlock({ lang, title, description, url, image: og, imageAlt: t.site, type: 'website', jsonld: { '@context': 'https://schema.org', '@graph': graph } }), { lang, title });
    html = applyNavigation(html, lang, page === 'index');
    html = applyFooterPdf(html, lang);
    html = tidy(html);
    writeFileSync(resolve(root, file), html);
  }
}

// The A–Z pages also carry a gallery view: every entry's image hung in a row.
// It stays hidden until the motion script offers the Index / Gallery switch.
for (const lang of ['en', 'he']) {
  const file = fileFor('glossary', lang);
  let html = read(file);
  const seen = new Set();
  const items = [];
  for (const [, href] of html.matchAll(/<li[^>]*>\s*<a[^>]*href="([a-z0-9-]+\.html)"[^>]*>[\s\S]*?<\/a>/g)) {
    const target = info[href];
    if (!target || seen.has(href)) continue;
    seen.add(href);
    items.push(target);
  }
  const labels = lang === 'he'
    ? { group: 'תצוגה', index: 'אינדקס', gallery: 'גלריה', corridor: 'גלריית הערכים', hint: 'גררו או גללו' }
    : { group: 'View', index: 'Index', gallery: 'Gallery', corridor: 'Gallery of entries', hint: 'Drag or scroll' };
  const cards = items.map((t, i) => `<li><a class="az-corridor-card" href="${t.file}"><span class="az-corridor-num">${String(i + 1).padStart(2, '0')}</span><span class="az-corridor-frame"><img alt="" decoding="async" loading="lazy" draggable="false" src="${t.image.src}" width="960" height="960"/></span><span class="az-corridor-name">${esc(t.name)}</span></a></li>`).join('');
  const block = `<!-- az:corridor:start --><div class="az-view-toggle" role="group" aria-label="${labels.group}" hidden><button type="button" data-view="index" aria-pressed="true">${labels.index}</button><button type="button" data-view="gallery" aria-pressed="false">${labels.gallery}</button></div>` +
    `<section class="az-corridor" aria-label="${labels.corridor}" data-lenis-prevent="" hidden><p class="az-corridor-hint" aria-hidden="true">${labels.hint}</p><ol class="az-corridor-track">${cards}</ol></section><!-- az:corridor:end -->`;
  html = html.replace(/<!-- az:corridor:start -->[\s\S]*?<!-- az:corridor:end -->/g, '');
  html = html.replace(/(<section class="az-tools">[\s\S]*?<\/section>)/, `$1${block}`);
  writeFileSync(resolve(root, file), html);
}

// Sitemap with English/Hebrew alternates and the date each entry last changed.
const sitemapPages = [...GENERAL_PAGES.filter(p => p !== 'index'), ...new Set(entries.map(f => info[f].slug))];
const urls = ['index', ...sitemapPages].flatMap(slug => ['en', 'he'].map(lang => {
  const file = fileFor(slug, lang);
  if (!existsSync(resolve(root, file))) return '';
  const en = fileFor(slug, 'en'), he = fileFor(slug, 'he');
  const lastmod = dates[file] ? `<lastmod>${dates[file]}</lastmod>` : '';
  const alternates = existsSync(resolve(root, he)) && existsSync(resolve(root, en))
    ? `<xhtml:link rel="alternate" hreflang="en" href="${BASE}${en}"/><xhtml:link rel="alternate" hreflang="he" href="${BASE}${he}"/><xhtml:link rel="alternate" hreflang="x-default" href="${BASE}${en}"/>` : '';
  return `  <url><loc>${BASE}${file}</loc>${lastmod}${alternates}</url>`;
})).filter(Boolean);
writeFileSync(resolve(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);

// Data for the PDF and preview-card builders.
writeFileSync(resolve(root, 'scripts/entries.json'), JSON.stringify(Object.values(info).map(({ file, lang, slug, name, image, date }) => ({ file, lang, slug, name, image: image.src, date })), null, 1) + '\n');
console.log(`Built ${entries.length} entries and ${GENERAL_PAGES.length * 2} other pages.`);
