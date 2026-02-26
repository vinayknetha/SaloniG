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

async function navigateToWeeklyStoreStatus(page: import('@playwright/test').Page) {
  // Click the "Open / Close" nav tab in the top bar (DoorOpen icon)
  // On desktop: text "OPEN / CLOSE" is visible; on mobile: icon only
  const openCloseBtn = page.getByText('Open / Close').first();
  const hasText = await openCloseBtn.isVisible({ timeout: 3000 }).catch(() => false);

  if (hasText) {
    await openCloseBtn.click();
  } else {
    // Mobile fallback: find the nav button group and click the Open/Close button
    // It's after Dashboard, Activity, Cash in the nav bar
    const navBar = page.locator('div.flex.bg-slate-800.p-1.rounded-xl');
    const buttons = navBar.locator('button');
    const count = await buttons.count();
    // Open/Close is typically the 4th button (index 3): Dashboard, Activity, Cash, Open/Close
    if (count > 3) {
      await buttons.nth(3).click();
    }
  }

  await expect(page.getByText('Weekly Store Status')).toBeVisible({ timeout: 10000 });
}

function isDesktop(testInfo: import('@playwright/test').TestInfo) {
  return testInfo.project.name === 'desktop-chrome';
}

// ── Desktop Tests ────────────────────────────────────────────────────

test.describe('Weekly Store Status — Desktop', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop tests');
    await login(page);
    await navigateToWeeklyStoreStatus(page);
  });

  test('page renders with heading and subtitle', async ({ page }) => {
    await expect(page.getByText('Weekly Store Status')).toBeVisible();
    await expect(page.getByText('Store operations for the week')).toBeVisible();
  });

  test('week navigation arrows and date range are visible', async ({ page }) => {
    // Previous week button
    const prevButton = page.locator('button').filter({ has: page.locator('svg.lucide-chevron-left') });
    await expect(prevButton).toBeVisible();

    // Next week button
    const nextButton = page.locator('button').filter({ has: page.locator('svg.lucide-chevron-right') });
    await expect(nextButton).toBeVisible();

    // Date range text
    const dateRange = page.locator('.min-w-\\[140px\\]');
    await expect(dateRange).toBeVisible();
  });

  test('can navigate to previous week and back', async ({ page }) => {
    const dateRangeLocator = page.locator('.min-w-\\[140px\\] span');
    const currentRange = await dateRangeLocator.textContent();

    // Go to previous week
    const prevButton = page.locator('button').filter({ has: page.locator('svg.lucide-chevron-left') });
    await prevButton.click();
    await page.waitForTimeout(1000);
    const prevRange = await dateRangeLocator.textContent();
    expect(prevRange).not.toBe(currentRange);

    // Go back to current week
    const nextButton = page.locator('button').filter({ has: page.locator('svg.lucide-chevron-right') });
    await nextButton.click();
    await page.waitForTimeout(1000);
    const restoredRange = await dateRangeLocator.textContent();
    expect(restoredRange).toBe(currentRange);
  });

  test('store sections show store name and status', async ({ page }) => {
    // Store names
    const storeNames = page.locator('h3.text-lg.font-bold.text-white');
    await expect(storeNames.first()).toBeVisible({ timeout: 10000 });
    const count = await storeNames.count();
    expect(count).toBeGreaterThan(0);

    // Status badges (Currently Open or Closed)
    const statusBadges = page.getByText(/^Currently Open$|^Closed$/);
    await expect(statusBadges.first()).toBeVisible({ timeout: 5000 });
  });

  test('weekly grid shows 7 day columns with day names and numbers', async ({ page }) => {
    // Header row is grid-cols-7 with day names (Mon, Tue...) and numbers
    const gridHeaders = page.locator('.grid.grid-cols-7').first();
    await expect(gridHeaders).toBeVisible({ timeout: 10000 });

    const dayLabels = gridHeaders.locator('.text-xs.font-bold');
    const count = await dayLabels.count();
    expect(count).toBe(7);
  });

  test('today column is highlighted', async ({ page }) => {
    const todayHeader = page.locator('.grid.grid-cols-7 .bg-indigo-600').first();
    await expect(todayHeader).toBeVisible({ timeout: 10000 });
  });

  test('day cells show operation status badges', async ({ page }) => {
    const statusTexts = page.locator('.grid.grid-cols-7 span.inline-flex');
    await expect(statusTexts.first()).toBeVisible({ timeout: 10000 });
  });

  test('clicking View button opens day detail panel', async ({ page }) => {
    const viewButton = page.locator('.grid.grid-cols-7 button').filter({ hasText: 'View' }).first();
    const hasView = await viewButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasView) {
      await viewButton.click();
      await expect(page.getByText('Store Operations').first()).toBeVisible({ timeout: 5000 });
      await expect(page.getByText('Opening').first()).toBeVisible();
      await expect(page.getByText('Closing').first()).toBeVisible();
      await expect(page.getByText('Status').first()).toBeVisible();
      await expect(page.getByText('Duration').first()).toBeVisible();
    }
  });
});

// ── Mobile Tests — Overflow & Responsiveness ─────────────────────────

test.describe('Weekly Store Status — Mobile Overflow', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
    await navigateToWeeklyStoreStatus(page);
  });

  test('page renders on mobile viewport', async ({ page }) => {
    await expect(page.getByText('Weekly Store Status')).toBeVisible();
    await expect(page.getByText('Store operations for the week')).toBeVisible();
  });

  test('weekly store status content area has no horizontal overflow', async ({ page }) => {
    // Check the main content area (not the global nav bar which may overflow on narrow screens)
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

  test('weekly grid fits within mobile viewport', async ({ page }) => {
    const gridContainer = page.locator('.grid.grid-cols-7').first();
    const hasGrid = await gridContainer.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasGrid) {
      const box = await gridContainer.boundingBox();
      if (box) {
        // Grid should not extend beyond viewport width
        expect(box.x + box.width).toBeLessThanOrEqual(380);
        expect(box.x).toBeGreaterThanOrEqual(-5);
      }
    }
  });

  test('all 7 day columns render on mobile', async ({ page }) => {
    const firstGrid = page.locator('.grid.grid-cols-7').first();
    const dayHeaders = firstGrid.locator('.text-xs.font-bold');
    await expect(dayHeaders.first()).toBeVisible({ timeout: 10000 });
    expect(await dayHeaders.count()).toBe(7);
  });

  test('day numbers and names are readable', async ({ page }) => {
    const firstGrid = page.locator('.grid.grid-cols-7').first();
    // Day numbers
    const dayNums = firstGrid.locator('.text-lg.font-black');
    await expect(dayNums.first()).toBeVisible({ timeout: 10000 });
    // Day short names
    const dayShorts = firstGrid.locator('.text-xs.font-bold');
    await expect(dayShorts.first()).toBeVisible();
  });

  test('status badges visible in mobile grid cells', async ({ page }) => {
    const statusBadges = page.locator('.grid.grid-cols-7 span.inline-flex');
    const hasBadges = await statusBadges.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (hasBadges) {
      const badge = await statusBadges.first().boundingBox();
      if (badge) {
        expect(badge.width).toBeGreaterThan(0);
        expect(badge.width).toBeLessThan(375);
      }
    }
  });

  test('store name and address are visible', async ({ page }) => {
    const storeName = page.locator('h3.text-lg.font-bold.text-white').first();
    await expect(storeName).toBeVisible({ timeout: 10000 });
    const storeAddress = page.locator('p.text-sm.text-slate-500').first();
    await expect(storeAddress).toBeVisible();
  });

  test('week navigation works on mobile', async ({ page }) => {
    const dateRange = page.locator('.min-w-\\[140px\\] span');
    const currentRange = await dateRange.textContent();

    const prevButton = page.locator('button').filter({ has: page.locator('svg.lucide-chevron-left') });
    await prevButton.click();
    await page.waitForTimeout(1000);
    expect(await dateRange.textContent()).not.toBe(currentRange);

    const nextButton = page.locator('button').filter({ has: page.locator('svg.lucide-chevron-right') });
    await nextButton.click();
    await page.waitForTimeout(1000);
    expect(await dateRange.textContent()).toBe(currentRange);
  });

  test('View button is tappable on mobile', async ({ page }) => {
    const viewButton = page.locator('.grid.grid-cols-7 button').filter({ hasText: 'View' }).first();
    const hasView = await viewButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasView) {
      const box = await viewButton.boundingBox();
      if (box) {
        expect(box.width).toBeGreaterThanOrEqual(20);
        expect(box.height).toBeGreaterThanOrEqual(15);
      }
      await viewButton.click();
      await expect(page.getByText('Store Operations').first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('detail panel fits within mobile viewport', async ({ page }) => {
    const viewButton = page.locator('.grid.grid-cols-7 button').filter({ hasText: 'View' }).first();
    const hasView = await viewButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasView) {
      await viewButton.click();
      await expect(page.getByText('Store Operations').first()).toBeVisible({ timeout: 5000 });

      // The detail grid uses grid-cols-2 on mobile — check it fits
      const openingSection = page.getByText('Opening').first();
      await expect(openingSection).toBeVisible();
      const openBox = await openingSection.boundingBox();
      if (openBox) {
        expect(openBox.x + openBox.width).toBeLessThanOrEqual(380);
      }

      // Verify no horizontal overflow after opening detail
      const scrollWidth = await page.evaluate(() => document.body.scrollWidth);
      expect(scrollWidth).toBeLessThanOrEqual(380);
    }
  });
});
