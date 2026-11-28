// Moves the glossary to its own address, e.g.:
//   node scripts/set-domain.mjs glossary.kilejones.com
// Do this only after the DNS record exists:
//   Type CNAME, Name "glossary", Value "kilejones-alt.github.io"
// It writes the CNAME file GitHub Pages reads, and rewrites every canonical,
// preview, sitemap and citation address from the old one to the new one.
// Then run build-site, build-og and build-pdf, check, commit and push.

import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';

const domain = process.argv[2];
if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) {
  console.error('Usage: node scripts/set-domain.mjs glossary.kilejones.com');
  process.exit(1);
}
const root = resolve(import.meta.dirname, '..');
const OLD = 'https://kilejones-alt.github.io/TheAntizionistGlossary/';
const NEW = `https://${domain}/`;

let changed = 0;
function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) { walk(path); continue; }
    if (!/\.(html|xml|txt|mjs|js|json|md|webmanifest)$/.test(name)) continue;
    const text = readFileSync(path, 'utf8');
    if (!text.includes(OLD) && !text.includes(OLD.slice(0, -1))) continue;
    writeFileSync(path, text.split(OLD).join(NEW).split(OLD.slice(0, -1)).join(NEW.slice(0, -1)));
    changed++;
  }
}
walk(root);
writeFileSync(resolve(root, 'CNAME'), `${domain}\n`);
console.log(`Set ${domain}: CNAME written, ${changed} files now use ${NEW}`);
