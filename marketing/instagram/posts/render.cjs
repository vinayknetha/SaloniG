const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const POSTS = [
  {
    dir: 'post-01',
    files: [
      { html: 'post-01-portrait-4x5.html', w: 1080, h: 1350 },
      { html: 'post-01-portrait-3x4.html', w: 1080, h: 1440 },
      { html: 'post-01-square-1x1.html',   w: 1080, h: 1080 },
      { html: 'post-01-variant-outcome.html', w: 1080, h: 1350 },
      { html: 'post-01-variant-trial.html',   w: 1080, h: 1350 },
      { html: 'post-01-final-outcome.html',   w: 1080, h: 1350 },
    ]
  }
];

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();

  for (const post of POSTS) {
    const postDir = path.join(__dirname, post.dir);
    for (const f of post.files) {
      const htmlPath = path.join(postDir, f.html);
      if (!fs.existsSync(htmlPath)) {
        console.log(`SKIP: ${f.html} not found`);
        continue;
      }
      await page.setViewport({ width: f.w, height: f.h, deviceScaleFactor: 2 });
      await page.goto('file:///' + htmlPath.replace(/\\/g, '/'), { waitUntil: 'networkidle0', timeout: 15000 });
      const pngName = f.html.replace('.html', '.png');
      await page.screenshot({ path: path.join(postDir, pngName), clip: { x: 0, y: 0, width: f.w, height: f.h } });
      console.log(`OK: ${post.dir}/${pngName} (${f.w}x${f.h} @2x)`);
    }
  }
  await browser.close();
  console.log('\nDone!');
})();
