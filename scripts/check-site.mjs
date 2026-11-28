import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname, sep } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const pages = readdirSync(root).filter(name => name.endsWith('.html'));
const failures = [];
const base = 'https://kilejones-alt.github.io/TheAntizionistGlossary/';

for (const name of pages) {
  const html = readFileSync(resolve(root, name), 'utf8');
  if (!/http-equiv=["']Content-Security-Policy["']/i.test(html)) failures.push(`${name}: missing Content Security Policy`);
  if (!/name=["']referrer["']\s+content=["']no-referrer["']/i.test(html) &&
      !/content=["']no-referrer["']\s+name=["']referrer["']/i.test(html)) failures.push(`${name}: missing referrer policy`);

  if (/<body\b[^>]*\bentry-page\b/i.test(html)) {
    const article = html.match(/<article\b[^>]*\bentry-main\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] || '';
    const text = article.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (text.length < 100) failures.push(`${name}: empty entry article`);
    const figure = html.match(/<figure\b[^>]*\bentry-image-blended\b[^>]*>([\s\S]*?)<\/figure>/i)?.[1] || '';
    if (!/<img\b[^>]*\bsrc=["'][^"']+["']/i.test(figure)) failures.push(`${name}: missing blended entry image`);
    // The Detector app reads exactly one entry article and its first paragraph.
    if ((html.match(/<article\b[^>]*\bentry-main\b/gi) || []).length !== 1) failures.push(`${name}: needs exactly one entry article`);
    if (!/<h1\b/i.test(html)) failures.push(`${name}: missing heading`);
    // Shared entry structure, added by scripts/build-site.mjs.
    if (!/<p class="entry-meta">[\s\S]*?<time datetime="\d{4}-\d{2}-\d{2}">/.test(html)) failures.push(`${name}: missing "Last updated" date (run node scripts/build-site.mjs)`);
    if (!html.includes('data-cite-box')) failures.push(`${name}: missing "How to cite" (run node scripts/build-site.mjs)`);
  }

  const og = html.match(/<meta property="og:image" content="https:\/\/kilejones-alt\.github\.io\/TheAntizionistGlossary\/([^"]+)"/)?.[1];
  if (og && !existsSync(resolve(root, og))) failures.push(`${name}: preview card ${og} is missing (run node scripts/build-og.mjs)`);

  for (const [, attribute, value] of html.matchAll(/\b(href|src)=["']([^"']+)["']/gi)) {
    if (/^(?:#|[a-z][a-z\d+.-]*:|\/\/)/i.test(value)) continue;
    const path = decodeURIComponent(value.split(/[?#]/, 1)[0]).replace(/^\/TheAntizionistGlossary\//, '');
    if (!path) continue;
    const target = resolve(dirname(resolve(root, name)), path);
    if ((!target.startsWith(root + sep) && target !== root) || !existsSync(target)) failures.push(`${name}: missing local ${attribute} ${value}`);
  }
}

for (const [name, language, canonical] of [
  ['detector-app.html', 'en', 'detector-app.html'],
  ['detector-app-he.html', 'he', 'detector-app-he.html'],
]) {
  const html = readFileSync(resolve(root, name), 'utf8');
  if (!html.includes(`href="${base}${canonical}" rel="canonical"`)) failures.push(`${name}: incorrect canonical URL`);
  if (!html.includes(`lang="${language}"`)) failures.push(`${name}: incorrect page language`);
  if (!html.includes('https://play.google.com/store/apps/details?id=com.kilejones.antizionismdetector')) failures.push(`${name}: missing original Play listing`);
  if (html.includes('com.kilejones.antizionismdetector.paid')) failures.push(`${name}: paid app link in original app page`);
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Checked ${pages.length} glossary pages, local links, browser policies, and original app links.`);
}
