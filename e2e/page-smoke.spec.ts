import { test, expect, Page } from '@playwright/test';

/**
 * Smoke tests for all major pages.
 * Catches "Cannot read properties of undefined" crashes,
 * error boundaries firing, and pages failing to render.
 *
 * Run: npx playwright test e2e/page-smoke.spec.ts
 */

const EMAIL = process.env.E2E_OWNER_EMAIL ?? 'vivekanand@likeme.com';
const PASSWORD = process.env.E2E_OWNER_PASSWORD ?? 'Salon@2024';

// ── Helpers ──────────────────────────────────────────────────────────

async function login(page: Page) {
  await page.goto('/');
  const alreadyLoggedIn = await page.getByText('QUICK ACTIONS').isVisible({ timeout: 5000 }).catch(() => false);
  if (alreadyLoggedIn) return;

  // Login form may be directly visible or behind a Login button
  const loginBtn = page.getByRole('button', { name: 'Login' });
  if (await loginBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await loginBtn.click();
  }

  // Fill credentials — placeholder text may vary
  const emailInput = page.getByPlaceholder(/email|phone/i).first();
  await emailInput.fill(EMAIL);
  await page.getByPlaceholder(/password/i).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByText('QUICK ACTIONS')).toBeVisible({ timeout: 30000 });
}

async function navigateViaQuickAction(page: Page, label: string) {
  // Click the quick action tile by label
  const tile = page.locator('button', { hasText: label }).first();
  await tile.click();
  await page.waitForTimeout(2000);
}

async function assertNoError(page: Page, pageName: string) {
  // Check for error boundary
  const errorBoundary = await page.getByText('Something went wrong').isVisible({ timeout: 1000 }).catch(() => false);
  expect(errorBoundary, `${pageName}: Error boundary should not be visible`).toBe(false);

  // Check for "The page encountered an error"
  const errorMessage = await page.getByText('The page encountered an error').isVisible({ timeout: 500 }).catch(() => false);
  expect(errorMessage, `${pageName}: Error message should not be visible`).toBe(false);

  // Check console errors for "Cannot read properties of undefined"
  // (collected via page.on('pageerror') in beforeEach)
}

async function goBackToDashboard(page: Page) {
  // Try back button first
  const backBtn = page.locator('button', { hasText: 'Back' }).first();
  if (await backBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
    await backBtn.click();
    await page.waitForTimeout(1000);
    return;
  }
  // Try clicking dashboard nav
  const dashBtn = page.locator('button:has-text("DASHBOARD")').first();
  if (await dashBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
    await dashBtn.click();
    await page.waitForTimeout(1000);
  }
}

// ── Tests ────────────────────────────────────────────────────────────

test.describe('Page Smoke Tests', () => {
  let pageErrors: string[] = [];

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    page.on('pageerror', error => {
      pageErrors.push(error.message);
    });
    await login(page);
  });

  test.afterEach(async () => {
    const criticalErrors = pageErrors.filter(e =>
      e.includes('Cannot read properties of undefined') ||
      e.includes('Cannot read properties of null') ||
      e.includes('is not a function') ||
      e.includes('toLocaleString')
    );
    expect(criticalErrors, `JS errors found: ${criticalErrors.join('; ')}`).toHaveLength(0);
  });

  test('Dashboard loads without errors', async ({ page }) => {
    await expect(page.getByText('QUICK ACTIONS')).toBeVisible();
    await assertNoError(page, 'Dashboard');
  });

  test('Daily Report loads without errors', async ({ page }) => {
    await navigateViaQuickAction(page, 'Daily Report');
    await expect(page.getByText('Daily Report')).toBeVisible({ timeout: 10000 });
    await assertNoError(page, 'Daily Report');
    // Verify data renders (revenue card should exist)
    const revenue = page.locator('text=Revenue').first();
    await expect(revenue).toBeVisible({ timeout: 5000 });
  });

  test('Sales Report loads without errors', async ({ page }) => {
    await navigateViaQuickAction(page, 'Sales Report');
    await expect(page.getByText('Sales Report')).toBeVisible({ timeout: 10000 });
    await assertNoError(page, 'Sales Report');
    // Check payment breakdown renders
    await expect(page.getByText('Total Revenue')).toBeVisible({ timeout: 5000 });
  });

  test('Sales Report - Yesterday preset loads', async ({ page }) => {
    await navigateViaQuickAction(page, 'Sales Report');
    await expect(page.getByText('Sales Report')).toBeVisible({ timeout: 10000 });
    // Click Yesterday
    await page.getByRole('button', { name: 'Yesterday' }).click();
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Sales Report - Yesterday');
  });

  test('Sales Report - This Week preset loads', async ({ page }) => {
    await navigateViaQuickAction(page, 'Sales Report');
    await expect(page.getByText('Sales Report')).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'This Week' }).click();
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Sales Report - This Week');
  });

  test('Activity page loads without errors', async ({ page }) => {
    // Navigate via nav bar
    const activityBtn = page.locator('button:has-text("ACTIVITY")').first();
    if (await activityBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await activityBtn.click();
    } else {
      await navigateViaQuickAction(page, 'Activity');
    }
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Activity');
  });

  test('Staff Performance page loads without errors', async ({ page }) => {
    await navigateViaQuickAction(page, 'Staff Performance');
    await expect(page.getByRole('heading', { name: 'Staff Performance' })).toBeVisible({ timeout: 10000 });
    await assertNoError(page, 'Staff Performance');

    // Click on first staff member to load detail view
    const staffCard = page.locator('[class*="rounded-xl"]').filter({ hasText: /session/ }).first();
    if (await staffCard.isVisible({ timeout: 3000 }).catch(() => false)) {
      await staffCard.click();
      await page.waitForTimeout(5000);
      await assertNoError(page, 'Staff Performance - Detail');
    }
  });

  test('Expenses Report loads without errors', async ({ page }) => {
    await navigateViaQuickAction(page, 'Expenses');
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Expenses Report');
  });

  test('Staff Advances Report loads without errors', async ({ page }) => {
    await navigateViaQuickAction(page, 'Staff Advances');
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Staff Advances Report');
  });

  test('Store Open Dashboard loads without errors', async ({ page }) => {
    // Navigate via nav bar
    const storeBtn = page.locator('button:has-text("STORE")').first();
    if (await storeBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await storeBtn.click();
    }
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Store Open Dashboard');
    // Verify weekly grid renders
    const weeklyTitle = page.getByText('Weekly Store Status');
    if (await weeklyTitle.isVisible({ timeout: 2000 }).catch(() => false)) {
      await expect(weeklyTitle).toBeVisible();
    }
  });

  test('Cash Management (Galla) loads without errors', async ({ page }) => {
    const cashBtn = page.locator('button:has-text("CASH")').first();
    if (await cashBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await cashBtn.click();
    } else {
      await navigateViaQuickAction(page, 'Cash');
    }
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Cash Management');
  });

  test('Staff Glance loads and back button works', async ({ page }) => {
    await navigateViaQuickAction(page, 'Staff Glance');
    await expect(page.getByText('Staff Glance')).toBeVisible({ timeout: 10000 });
    await assertNoError(page, 'Staff Glance');

    // Test back button doesn't go to blank page
    const backBtn = page.locator('button').filter({ has: page.locator('svg') }).first();
    await backBtn.click();
    await page.waitForTimeout(2000);
    // Should be back on dashboard, not blank
    const isBlank = await page.locator('main').evaluate(el => el.innerHTML.trim() === '');
    expect(isBlank, 'Back button should not lead to blank page').toBe(false);
  });

  test('Store Insights loads without errors', async ({ page }) => {
    await navigateViaQuickAction(page, 'Store Insights');
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Store Insights');
  });

  test('Client Directory loads without errors', async ({ page }) => {
    await navigateViaQuickAction(page, 'Clients');
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Client Directory');
  });

  test('Subscription page loads without errors', async ({ page }) => {
    await navigateViaQuickAction(page, 'Subscription');
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Subscription');
    // Should show plan info, not error
    const planText = page.getByText(/Current Plan|Start|Grow|Expand/i).first();
    await expect(planText).toBeVisible({ timeout: 5000 });
  });

  test('Settings page loads without errors', async ({ page }) => {
    await navigateViaQuickAction(page, 'Settings');
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Settings');
    // Verify tabs render
    await expect(page.getByText('Notifications', { exact: true }).first()).toBeVisible({ timeout: 3000 });
  });

  test('Navigate through date ranges on Daily Report', async ({ page }) => {
    await navigateViaQuickAction(page, 'Daily Report');
    await expect(page.getByText('Daily Report')).toBeVisible({ timeout: 10000 });

    // Go to previous day
    const prevBtn = page.locator('button').filter({ has: page.locator('svg.w-5.h-5') }).first();
    await prevBtn.click();
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Daily Report - Previous Day');

    // Go back another day
    await prevBtn.click();
    await page.waitForTimeout(3000);
    await assertNoError(page, 'Daily Report - 2 Days Ago');
  });
});
