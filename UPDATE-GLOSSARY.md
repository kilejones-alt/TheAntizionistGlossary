# Update the Glossary

This repository is the single source for the public Glossary. The original Antizionism Detector app requests a term's first article paragraph from these published pages when the term opens. Some terms retain approved saved text when a page cannot be read. A Glossary text edit does not require a Google Play or Netlify release.

1. Edit the matching English entry file, such as `zionism-is-racism.html`. Keep its source links and image credits accurate. Edit only the text inside `<article class="entry-main">`; the first paragraph is what the app shows. If the Hebrew page should change too, edit its matching `-he.html` file.
2. Run `node scripts/build-site.mjs`. It refreshes each entry's "Last updated" date (taken from the date the entry text last changed), reading time, related terms, "How to cite" box, search and link-preview tags, and the sitemap. To change an entry's related terms, edit the `RELATED` list at the top of that script.
3. Optional, when an entry's name or image changed: `node scripts/build-og.mjs` remakes the link-preview cards in `og/`. When entry text changed: `node scripts/build-pdf.mjs` rebuilds the downloadable `the-antizionist-glossary.pdf`. Both need Playwright with Chromium.
4. Run `node scripts/check-site.mjs` from this repository. It checks every page's local links and browser policy, plus the original app's Glossary pages.
5. Commit and push to `main`. Once GitHub Pages publishes, open the edited live page and the same term in the original app. The app requests the current paragraph and retains a saved copy for offline use.

For an app feature, purchase, research, or design change, use the separate `kilejones-alt/antizionistdetector` repository and its `web/FIRST-APP-UPDATES.md` checklist. The second paid app has its own release path.

Live Glossary: https://kilejones-alt.github.io/TheAntizionistGlossary/
