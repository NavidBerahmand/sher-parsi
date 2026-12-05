#!/bin/sh
# Cloudflare Pages build: puts the site and the poem data of both repositories into dist/.
# The 202 poets of NavidBerahmand/sher-parsi-data go to dist/sher-parsi-data/, so the manifest's
# "R":"../sher-parsi-data/data/" resolves to /sher-parsi-data/data/ on sorayesh.com, as it did on GitHub Pages.
set -e
rm -rf dist && mkdir dist
cp -r index.html sw.js manifest.webmanifest LICENSE css js fonts icons img data welcome dist/
cp robots.txt dist/
# Pages serves 404.html for any address that is not a file. Normally the function (functions/) answers every page
# address first; if it ever cannot (the Workers free plan's 100,000 requests a day are used up and the project fails
# open), a poem link must still open its poem, so 404.html is the app itself, marked noindex.
sed 's|<head>|<head>\n  <meta name="robots" content="noindex">|' index.html > dist/404.html
grep -q 'content="noindex"' dist/404.html
git clone --depth 1 https://github.com/NavidBerahmand/sher-parsi-data.git dist/sher-parsi-data
rm -rf dist/sher-parsi-data/.git dist/sher-parsi-data/README.md
# Each page's title and description for the server (functions/), the sitemaps, and which addresses are pages.
node tools/build_pages.mjs dist
echo "files: $(find dist -type f | wc -l)"
