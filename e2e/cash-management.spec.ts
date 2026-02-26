import { test, expect } from '@playwright/test';

// ── Helpers ──────────────────────────────────────────────────────────

async function login(page: import('@playwright/test').Page) {
  await page.goto('/');

  const alreadyLoggedIn = await page.getByText('QUICK ACTIONS').isVisible({ timeout: 3000 }).catch(() => false);
  if (alreadyLoggedIn) return;

  await page.getByRole('button', { name: 'Login' }).click();

  const email = process.env.E2E_OWNER_EMAIL ?? 'vivekanand@likeme.com';
  const password = process.env.E2E_OWNER_PASSWORD ?? 'Salon@2024';

  await page.getByPlaceholder('Enter your email').fill(email);
  await page.getByPlaceholder('Enter your password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();

  await expect(page.getByText('QUICK ACTIONS')).toBeVisible({ timeout: 20000 });
}

async function navigateToCashManagement(page: import('@playwright/test').Page) {
  // Click the "Cash" quick action card on the Owner dashboard
  const cashCard = page.locator('button').filter({ hasText: 'Cash' }).first();
  await cashCard.click();
  // Wait for the Cash Management page heading (Wallet icon + title)
  await expect(page.locator('h2').filter({ hasText: /Galla|Collection|Cash/i })).toBeVisible({ timeout: 10000 });
}

function isDesktop(testInfo: import('@playwright/test').TestInfo) {
  return testInfo.project.name === 'desktop-chrome';
}

// ── Desktop Tests ────────────────────────────────────────────────────

test.describe('Cash Management — Desktop', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop tests');
    await login(page);
    await navigateToCashManagement(page);
  });

  test('page renders with heading and subtitle', async ({ page }) => {
    // The heading contains "Galla" (for Owner aggregate) or "Collection"
    const heading = page.locator('h2').filter({ hasText: /Galla|Collection|Cash/i });
    await expect(heading).toBeVisible();
    // Subtitle text should be visible
    const subtitle = page.locator('p.text-slate-400.text-sm');
    await expect(subtitle.first()).toBeVisible();
  });

  test('date navigation controls are visible', async ({ page }) => {
    // Previous day button
    const prevButton = page.locator('button').filter({ has: page.locator('svg.lucide-chevron-left') }).first();
    await expect(prevButton).toBeVisible();

    // Next day button
    const nextButton = page.locator('button').filter({ has: page.locator('svg.lucide-chevron-right') }).first();
    await expect(nextButton).toBeVisible();

    // Date display with calendar icon
    const dateDisplay = page.locator('.min-w-\\[140px\\]');
    await expect(dateDisplay).toBeVisible();
  });

  test('tab bar shows Daily Overview and Cash Advances tabs', async ({ page }) => {
    // Daily Overview tab (active by default)
    const overviewTab = page.locator('button').filter({ hasText: /Daily Overview|Overview/i }).first();
    await expect(overviewTab).toBeVisible();

    // Cash Advances tab
    const advancesTab = page.locator('button').filter({ hasText: /Cash Advances|Advances/i }).first();
    await expect(advancesTab).toBeVisible();
  });

  test('Store Expenses tab is visible for Owner role', async ({ page }) => {
    const expensesTab = page.locator('button').filter({ hasText: /Store Expenses|Expenses/i }).first();
    await expect(expensesTab).toBeVisible();
  });

  test('aggregate view shows store cards for Owner', async ({ page }) => {
    // Owner sees store cards in aggregate view (no store selected)
    const storeCards = page.locator('button').filter({ has: page.locator('svg.lucide-building-2') });
    await expect(storeCards.first()).toBeVisible({ timeout: 10000 });
    const count = await storeCards.count();
    expect(count).toBeGreaterThan(0);
  });

  test('store cards display store name and total sales', async ({ page }) => {
    // Store name
    const storeName = page.locator('h3.font-bold.text-white.text-lg').first();
    await expect(storeName).toBeVisible({ timeout: 10000 });

    // Total sales amount (formatted currency)
    const salesAmount = page.locator('.text-xl.font-black.text-white').first();
    await expect(salesAmount).toBeVisible();
  });

  test('clicking a store card drills into store detail', async ({ page }) => {
    // Click the first store card
    const storeCard = page.locator('button').filter({ has: page.locator('svg.lucide-building-2') }).first();
    await storeCard.click();

    // "Back to All Stores" button should appear
    const backButton = page.locator('button').filter({ hasText: /Back to All|All Stores/i });
    await expect(backButton).toBeVisible({ timeout: 10000 });

    // Overview stats cards should be visible (Net Cash, Total Revenue, etc.)
    const statCards = page.locator('.rounded-3xl.p-5');
    await expect(statCards.first()).toBeVisible({ timeout: 5000 });
  });

  test('store detail shows revenue and cash summary cards', async ({ page }) => {
    // Drill into first store
    const storeCard = page.locator('button').filter({ has: page.locator('svg.lucide-building-2') }).first();
    await storeCard.click();
    await page.waitForTimeout(1000);

    // Should see "Net Cash in Drawer" or similar metric (for Owner/Manager)
    const netCashLabel = page.getByText(/Net Cash|Drawer/i).first();
    await expect(netCashLabel).toBeVisible({ timeout: 10000 });

    // Total Revenue card
    const revenueLabel = page.getByText(/Total Sales|Revenue/i).first();
    await expect(revenueLabel).toBeVisible();
  });

  test('transactions table is visible with headers', async ({ page }) => {
    // Drill into a store to see the transactions table
    const storeCard = page.locator('button').filter({ has: page.locator('svg.lucide-building-2') }).first();
    await storeCard.click();
    await page.waitForTimeout(1000);

    // All Transactions heading
    const historyHeading = page.getByText(/All Transactions/i).first();
    await expect(historyHeading).toBeVisible({ timeout: 10000 });

    // Table headers
    const table = page.locator('table').first();
    await expect(table).toBeVisible();
  });

  test('flat and hourly view toggle buttons are visible', async ({ page }) => {
    // Drill into a store
    const storeCard = page.locator('button').filter({ has: page.locator('svg.lucide-building-2') }).first();
    await storeCard.click();
    await page.waitForTimeout(1000);

    const flatButton = page.locator('button').filter({ hasText: 'Flat' });
    await expect(flatButton).toBeVisible({ timeout: 10000 });

    const hourlyButton = page.locator('button').filter({ hasText: 'Hourly' });
    await expect(hourlyButton).toBeVisible();
  });

  test('search and filter controls are present', async ({ page }) => {
    // Drill into a store
    const storeCard = page.locator('button').filter({ has: page.locator('svg.lucide-building-2') }).first();
    await storeCard.click();
    await page.waitForTimeout(1000);

    // Search input
    const searchInput = page.getByPlaceholder(/Search client|Search/i);
    await expect(searchInput).toBeVisible({ timeout: 10000 });

    // Payment filter dropdown
    const paymentFilter = page.locator('select').filter({ has: page.locator('option[value="CASH"]') });
    await expect(paymentFilter).toBeVisible();
  });

  test('can navigate to previous day and back', async ({ page }) => {
    const dateDisplay = page.locator('.min-w-\\[140px\\]');
    const currentDate = await dateDisplay.textContent();

    const prevButton = page.locator('button').filter({ has: page.locator('svg.lucide-chevron-left') }).first();
    await prevButton.click();
    await page.waitForTimeout(1000);
    const prevDate = await dateDisplay.textContent();
    expect(prevDate).not.toBe(currentDate);

    const nextButton = page.locator('button').filter({ has: page.locator('svg.lucide-chevron-right') }).first();
    await nextButton.click();
    await page.waitForTimeout(1000);
    const restoredDate = await dateDisplay.textContent();
    expect(restoredDate).toBe(currentDate);
  });

  test('can switch to Cash Advances tab', async ({ page }) => {
    const advancesTab = page.locator('button').filter({ hasText: /Cash Advances|Advances/i }).first();
    await advancesTab.click();

    // Should see "Request Advance" button
    const requestButton = page.locator('button').filter({ hasText: /Request Advance|Request/i });
    await expect(requestButton).toBeVisible({ timeout: 10000 });
  });

  test('Cash Advances tab shows request list or empty state', async ({ page }) => {
    const advancesTab = page.locator('button').filter({ hasText: /Cash Advances|Advances/i }).first();
    await advancesTab.click();
    await page.waitForTimeout(1000);

    // Either shows advance cards or empty state
    const hasCards = await page.locator('.bg-slate-800.border.border-slate-700.rounded-2xl.p-4').first().isVisible({ timeout: 5000 }).catch(() => false);
    const hasEmpty = await page.getByText(/No requests|no advance/i).first().isVisible({ timeout: 2000 }).catch(() => false);
    expect(hasCards || hasEmpty).toBeTruthy();
  });

  test('can switch to Store Expenses tab', async ({ page }) => {
    const expensesTab = page.locator('button').filter({ hasText: /Store Expenses|Expenses/i }).first();
    await expensesTab.click();

    // Should see "Add Transaction" button
    const addButton = page.locator('button').filter({ hasText: /Add Transaction|Add/i });
    await expect(addButton).toBeVisible({ timeout: 10000 });
  });

  test('Store Expenses tab shows expense table or empty state', async ({ page }) => {
    const expensesTab = page.locator('button').filter({ hasText: /Store Expenses|Expenses/i }).first();
    await expensesTab.click();
    await page.waitForTimeout(1000);

    // Table should be present
    const table = page.locator('table');
    await expect(table).toBeVisible({ timeout: 5000 });

    // Headers: Time, Category, Description, By, Amount
    const headers = table.locator('thead th');
    expect(await headers.count()).toBeGreaterThanOrEqual(4);
  });

  test('back to all stores button works', async ({ page }) => {
    // Drill into first store
    const storeCard = page.locator('button').filter({ has: page.locator('svg.lucide-building-2') }).first();
    await storeCard.click();
    await expect(page.locator('button').filter({ hasText: /Back to All|All Stores/i })).toBeVisible({ timeout: 10000 });

    // Click back
    await page.locator('button').filter({ hasText: /Back to All|All Stores/i }).click();

    // Store cards should reappear
    await expect(page.locator('button').filter({ has: page.locator('svg.lucide-building-2') }).first()).toBeVisible({ timeout: 10000 });
  });
});

// ── Mobile Tests — Overflow & Responsiveness ─────────────────────────

test.describe('Cash Management — Mobile Overflow', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
    await navigateToCashManagement(page);
  });

  test('page renders on mobile viewport', async ({ page }) => {
    const heading = page.locator('h2').filter({ hasText: /Galla|Collection|Cash/i });
    await expect(heading).toBeVisible();
  });

  test('content area has no horizontal overflow', async ({ page }) => {
    const contentOverflow = await page.evaluate(() => {
      const mainContent = document.querySelector('.animate-in.fade-in') as HTMLElement;
      if (!mainContent) return { fits: true };
      return {
        fits: mainContent.scrollWidth <= window.innerWidth + 5,
        scrollWidth: mainContent.scrollWidth,
        viewportWidth: window.innerWidth
      };
    });
    expect(contentOverflow.fits).toBeTruthy();
  });

  test('date navigation fits within mobile viewport', async ({ page }) => {
    const dateNav = page.locator('.bg-slate-800.p-1\\.5.rounded-xl.border.border-slate-700').first();
    const hasDateNav = await dateNav.isVisible({ timeout: 5000 }).catch(() => false);
    if (hasDateNav) {
      const box = await dateNav.boundingBox();
      if (box) {
        expect(box.x + box.width).toBeLessThanOrEqual(380);
        expect(box.x).toBeGreaterThanOrEqual(-5);
      }
    }
  });

  test('tab bar fits on mobile and is scrollable', async ({ page }) => {
    const tabBar = page.locator('.flex.bg-slate-800.p-1.rounded-xl').first();
    await expect(tabBar).toBeVisible({ timeout: 5000 });
    const box = await tabBar.boundingBox();
    if (box) {
      // Tab bar should not overflow the viewport
      expect(box.x + box.width).toBeLessThanOrEqual(380);
    }
  });

  test('store cards stack vertically on mobile', async ({ page }) => {
    const storeCards = page.locator('button').filter({ has: page.locator('svg.lucide-building-2') });
    const count = await storeCards.count();

    if (count > 1) {
      const firstBox = await storeCards.nth(0).boundingBox();
      const secondBox = await storeCards.nth(1).boundingBox();
      if (firstBox && secondBox) {
        // Cards should stack vertically (second card below first)
        expect(secondBox.y).toBeGreaterThan(firstBox.y);
        // Each card should fit within viewport width
        expect(firstBox.x + firstBox.width).toBeLessThanOrEqual(380);
        expect(secondBox.x + secondBox.width).toBeLessThanOrEqual(380);
      }
    }
  });

  test('store card content is readable on mobile', async ({ page }) => {
    const storeName = page.locator('h3.font-bold.text-white.text-lg').first();
    await expect(storeName).toBeVisible({ timeout: 10000 });
    const box = await storeName.boundingBox();
    if (box) {
      expect(box.width).toBeGreaterThan(0);
      expect(box.x + box.width).toBeLessThanOrEqual(380);
    }
  });

  test('overview stats cards fit on mobile after store drill-in', async ({ page }) => {
    // Click first store
    const storeCard = page.locator('button').filter({ has: page.locator('svg.lucide-building-2') }).first();
    const hasStore = await storeCard.isVisible({ timeout: 5000 }).catch(() => false);
    if (hasStore) {
      await storeCard.click();
      await page.waitForTimeout(1000);

      // Check stat cards don't overflow
      const statCards = page.locator('.rounded-3xl.p-5');
      const cardCount = await statCards.count();
      for (let i = 0; i < Math.min(cardCount, 4); i++) {
        const box = await statCards.nth(i).boundingBox();
        if (box) {
          expect(box.x + box.width).toBeLessThanOrEqual(380);
        }
      }
    }
  });

  test('transactions table scrolls horizontally on mobile', async ({ page }) => {
    // Drill into a store
    const storeCard = page.locator('button').filter({ has: page.locator('svg.lucide-building-2') }).first();
    const hasStore = await storeCard.isVisible({ timeout: 5000 }).catch(() => false);
    if (hasStore) {
      await storeCard.click();
      await page.waitForTimeout(1000);

      // The overflow-x-auto container wrapping the table
      const scrollContainer = page.locator('.overflow-x-auto').first();
      const hasTable = await scrollContainer.isVisible({ timeout: 5000 }).catch(() => false);
      if (hasTable) {
        const box = await scrollContainer.boundingBox();
        if (box) {
          // Container itself shouldn't break out of viewport
          expect(box.x + box.width).toBeLessThanOrEqual(380);
        }
      }
    }
  });

  test('Cash Advances tab works on mobile', async ({ page }) => {
    const advancesTab = page.locator('button').filter({ hasText: /Cash Advances|Advances/i }).first();
    await advancesTab.click();

    const requestButton = page.locator('button').filter({ hasText: /Request Advance|Request/i });
    await expect(requestButton).toBeVisible({ timeout: 10000 });

    // Request button should fit in viewport
    const box = await requestButton.boundingBox();
    if (box) {
      expect(box.x + box.width).toBeLessThanOrEqual(380);
    }
  });

  test('advance request cards fit within mobile viewport', async ({ page }) => {
    const advancesTab = page.locator('button').filter({ hasText: /Cash Advances|Advances/i }).first();
    await advancesTab.click();
    await page.waitForTimeout(1000);

    const cards = page.locator('.bg-slate-800.border.border-slate-700.rounded-2xl.p-4');
    const cardCount = await cards.count();
    for (let i = 0; i < Math.min(cardCount, 3); i++) {
      const box = await cards.nth(i).boundingBox();
      if (box) {
        expect(box.x + box.width).toBeLessThanOrEqual(380);
      }
    }
  });

  test('week navigation works on mobile', async ({ page }) => {
    const dateDisplay = page.locator('.min-w-\\[140px\\]');
    const currentDate = await dateDisplay.textContent();

    const prevButton = page.locator('button').filter({ has: page.locator('svg.lucide-chevron-left') }).first();
    await prevButton.click();
    await page.waitForTimeout(1000);
    expect(await dateDisplay.textContent()).not.toBe(currentDate);

    const nextButton = page.locator('button').filter({ has: page.locator('svg.lucide-chevron-right') }).first();
    await nextButton.click();
    await page.waitForTimeout(1000);
    expect(await dateDisplay.textContent()).toBe(currentDate);
  });
});
