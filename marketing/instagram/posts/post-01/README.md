# Post 01: Public Store Page Launch

## Files
| File | Size | Ratio | Use |
|------|------|-------|-----|
| `post-01-portrait-4x5.html` | 1080x1350 | 4:5 | Instagram Feed (standard portrait) |
| `post-01-portrait-3x4.html` | 1080x1440 | 3:4 | Instagram Feed (2026 recommended) |
| `post-01-square-1x1.html` | 1080x1080 | 1:1 | Instagram Feed (grid-safe square) |

## How to Render to PNG

### Option 1: Browser Screenshot
1. Open the HTML file in Chrome
2. Open DevTools (F12) → Device toolbar
3. Set viewport to exact dimensions (e.g., 1080x1350)
4. Screenshot: Cmd+Shift+P → "Capture full size screenshot"

### Option 2: CLI (Puppeteer)
```bash
npx puppeteer screenshot post-01-portrait-4x5.html --width 1080 --height 1350 --output post-01-4x5.png
```

### Option 3: Use this quick script
```bash
node -e "
const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  const files = [
    { html: 'post-01-portrait-4x5.html', w: 1080, h: 1350 },
    { html: 'post-01-portrait-3x4.html', w: 1080, h: 1440 },
    { html: 'post-01-square-1x1.html',   w: 1080, h: 1080 },
  ];
  for (const f of files) {
    await page.setViewport({ width: f.w, height: f.h, deviceScaleFactor: 1 });
    await page.goto('file://' + __dirname + '/' + f.html, { waitUntil: 'networkidle0' });
    await page.screenshot({ path: f.html.replace('.html', '.png'), fullPage: true });
    console.log('Saved:', f.html.replace('.html', '.png'));
  }
  await browser.close();
})();
"
```

## Caption (copy-paste ready)
```
Your salon deserves more than just a Google listing.

Every salon on SalonMate gets a stunning public store page — gallery, team profiles, live hours, offers, and a Book Now button.

No website needed. No developer needed. Just your salon, looking professional online in 5 minutes.

Your customers are searching for you right now. What will they find?

DM us "STORE PAGE" to see a live example

#SalonMarketing #SalonWebsite #BeautySalonOnline #SalonMate #DigitalSalon #SalonBranding #BeautyBusiness #SalonTech #OnlinePresence #SalonOwner
```

## Progress
- [ ] Designed (HTML created)
- [ ] Rendered to PNG
- [ ] Caption finalized
- [ ] Scheduled
- [ ] Posted
