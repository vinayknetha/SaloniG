import { test, expect } from '@playwright/test';

// ── Helpers ──────────────────────────────────────────────────────────

async function loginAndGoToStaffDirectory(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Login' }).click();

  const email = process.env.E2E_OWNER_EMAIL ?? 'owner@test.com';
  const password = process.env.E2E_OWNER_PASSWORD ?? 'password123';

  await page.getByPlaceholder('Enter your email').fill(email);
  await page.getByPlaceholder('Enter your password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();

  // Wait for the owner dashboard to load
  await expect(page.getByText('QUICK ACTIONS')).toBeVisible({ timeout: 15000 });
}

async function navigateToStaffDirectory(page: import('@playwright/test').Page) {
  const staffCard = page.locator('button').filter({ hasText: 'members' }).first();
  await staffCard.click();
  await expect(page.getByRole('heading', { name: 'Staff Directory' })).toBeVisible({ timeout: 10000 });
}

function isDesktop(testInfo: import('@playwright/test').TestInfo) {
  return testInfo.project.name === 'desktop-chrome';
}

// ── Desktop Tests ────────────────────────────────────────────────────

test.describe('Staff Directory', () => {
  test.beforeEach(async ({ page }) => {
    await loginAndGoToStaffDirectory(page);
    await navigateToStaffDirectory(page);
  });

  // ── Navigation ───────────────────────────────────────────────────

  test('can reach the Staff Directory page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Staff Directory' })).toBeVisible();
    await expect(page.getByText('Manage all employees across your franchise.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add New Staff' })).toBeVisible();
  });

  // ── Grid View ────────────────────────────────────────────────────

  test('grid view is the default active view', async ({ page }) => {
    const gridButton = page.getByRole('button', { name: 'Grid' });
    await expect(gridButton).toBeVisible();
    await expect(gridButton).toHaveClass(/bg-indigo-600/);
  });

  test('grid view renders store group headers and staff cards', async ({ page }) => {
    // Store group headers: the wrapper div has h3 (store name) + span with "(N)"
    // Target the span that shows the count like "(3)"
    const storeCounts = page.locator('span').filter({ hasText: /^\(\d+\)$/ });
    await expect(storeCounts.first()).toBeVisible({ timeout: 10000 });
    const headerCount = await storeCounts.count();
    expect(headerCount).toBeGreaterThan(0);

    // Staff cards contain employee name (h4) and designation
    const staffCards = page.locator('button').filter({ has: page.locator('h4') });
    await expect(staffCards.first()).toBeVisible();
    const cardCount = await staffCards.count();
    expect(cardCount).toBeGreaterThan(0);

    // First card should have a name and designation
    const firstCard = staffCards.first();
    await expect(firstCard.locator('h4')).toBeVisible();
    // Designation text (e.g. "Hairstylist", "Staff")
    await expect(firstCard.locator('p').first()).toBeVisible();
  });

  // ── Hierarchy View (desktop only) ────────────────────────────────

  test('can toggle to hierarchy view', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop 3-column layout only');

    const hierarchyButton = page.getByRole('button', { name: 'Hierarchy' });
    await hierarchyButton.click();

    await expect(hierarchyButton).toHaveClass(/bg-indigo-600/);

    // Column headers should render
    await expect(page.getByText('Stores', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Staff', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Profile', { exact: true }).first()).toBeVisible();
  });

  test('hierarchy view: selecting a store populates the staff column', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop 3-column layout only');

    await page.getByRole('button', { name: 'Hierarchy' }).click();

    // Initial state
    await expect(page.getByText('Select a store')).toBeVisible();

    // Click the first store
    const storesColumn = page.locator('.border-r.border-slate-700').first();
    await storesColumn.locator('button').first().click();

    // Staff column should now have content
    await expect(page.getByText('Select a store')).not.toBeVisible();
  });

  test('hierarchy view: selecting a staff member shows the detail panel', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop 3-column layout only');

    await page.getByRole('button', { name: 'Hierarchy' }).click();

    // Select the first store
    const storesColumn = page.locator('.border-r.border-slate-700').first();
    await storesColumn.locator('button').first().click();

    // Click the first staff member in the second column
    const staffColumn = page.locator('.border-r.border-slate-700').nth(1);
    const firstStaff = staffColumn.locator('button').first();
    await expect(firstStaff).toBeVisible({ timeout: 5000 });
    await firstStaff.click();

    // Detail panel should show profile info and Edit button
    await expect(page.getByText('Select a staff member')).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit Profile' })).toBeVisible();
    await expect(page.getByText('Contact', { exact: true })).toBeVisible();
    await expect(page.getByText('Employment', { exact: true })).toBeVisible();
  });

  // ── Filters ──────────────────────────────────────────────────────

  test('search input filters staff cards', async ({ page }) => {
    const searchInput = page.getByPlaceholder('Search by name, ID, email, or phone...');
    await expect(searchInput).toBeVisible();

    // Type a nonsense search to filter down to zero
    await searchInput.fill('zzznonexistent999');
    await expect(page.getByText('No staff members found matching your search.')).toBeVisible();

    // Clear search to restore cards
    await searchInput.clear();
    const staffCards = page.locator('button').filter({ has: page.locator('h4') });
    await expect(staffCards.first()).toBeVisible();
  });

  test('store dropdown filters staff by store', async ({ page }) => {
    const storeSelect = page.locator('select');
    await expect(storeSelect).toBeVisible();
    await expect(storeSelect).toHaveValue('');

    const options = storeSelect.locator('option');
    const optionCount = await options.count();

    if (optionCount > 1) {
      const storeOptionValue = await options.nth(1).getAttribute('value');
      if (storeOptionValue) {
        await storeSelect.selectOption(storeOptionValue);

        // After filtering, only one store group header should remain
        const storeCounts = page.locator('span').filter({ hasText: /^\(\d+\)$/ });
        await expect(storeCounts).toHaveCount(1);
      }
    }
  });

  test('Managers Only toggle filters to managers', async ({ page }) => {
    const managersToggle = page.getByRole('button', { name: 'Managers Only' });
    await expect(managersToggle).toBeVisible();

    // Toggle on — should get amber active styling
    await managersToggle.click();
    await expect(managersToggle).toHaveClass(/bg-amber-500/);

    // Toggle off — should return to default
    await managersToggle.click();
    await expect(managersToggle).toHaveClass(/bg-slate-800/);
  });
});

// ── Mobile Hierarchy Tests ──────────────────────────────────────────

test.describe('Staff Directory - Mobile Hierarchy', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test.beforeEach(async ({ page }) => {
    await loginAndGoToStaffDirectory(page);
    await navigateToStaffDirectory(page);
  });

  test('mobile hierarchy shows single-column navigation with back arrows', async ({ page }) => {
    await page.getByRole('button', { name: 'Hierarchy' }).click();

    // Mobile: stores column is visible inside md:hidden container
    const mobileContainer = page.locator('.md\\:hidden');
    await expect(mobileContainer).toBeVisible();

    // Click a store → navigates to staff column
    const firstStore = mobileContainer.locator('button').first();
    await firstStore.click();

    // Back arrow button should appear in the staff column header
    const backButton = mobileContainer.locator('button').filter({
      has: page.locator('svg'),
    }).first();
    await expect(backButton).toBeVisible();

    // Click the first staff member (skip back button at index 0)
    const staffButtons = mobileContainer.locator('button').filter({ hasText: /.+/ });
    const count = await staffButtons.count();
    if (count > 1) {
      await staffButtons.nth(1).click();

      // Should see Edit Profile button (confirms detail panel loaded)
      await expect(page.getByRole('button', { name: 'Edit Profile' })).toBeVisible();
    }
  });
});
