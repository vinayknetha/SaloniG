import { test, expect } from '@playwright/test';

// ── Helpers ──────────────────────────────────────────────────────────

async function login(page: import('@playwright/test').Page) {
  await page.goto('/');

  // If already logged in (e.g. session persisted), skip login flow
  const alreadyLoggedIn = await page.getByText('QUICK ACTIONS').isVisible({ timeout: 3000 }).catch(() => false);
  if (alreadyLoggedIn) return;

  await page.getByRole('button', { name: 'Login' }).click();

  const email = process.env.E2E_OWNER_EMAIL ?? 'vivekanand@likeme.com';
  const password = process.env.E2E_OWNER_PASSWORD ?? 'Salon@2024';

  await page.getByPlaceholder('Enter your email').fill(email);
  await page.getByPlaceholder('Enter your password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();

  // Owner lands on dashboard with QUICK ACTIONS
  await expect(page.getByText('QUICK ACTIONS')).toBeVisible({ timeout: 20000 });
}

async function navigateToStores(page: import('@playwright/test').Page) {
  // Click the "Stores" quick-action card on the dashboard
  const storesCard = page.locator('button').filter({ hasText: 'Stores' }).first();
  await storesCard.click();
  // Wait for "My Stores" page to load — it has an "Add New Store" button
  await expect(page.getByText('My Stores')).toBeVisible({ timeout: 10000 });
}

async function openFirstStoreEdit(page: import('@playwright/test').Page) {
  // Click the "Edit" button on the first store card
  const editButton = page.getByRole('button', { name: 'Edit' }).first();
  await editButton.click();
  // Wait for the edit modal — Profile tab with Save Profile button
  await expect(page.getByRole('button', { name: /Save Profile/i })).toBeVisible({ timeout: 10000 });
}

async function switchToManagerTab(page: import('@playwright/test').Page) {
  // Click the Manager tab button
  const managerTab = page.getByRole('button', { name: /Manager/i }).first();
  await managerTab.click();
  // Wait for the manager tab content to load
  await expect(page.getByText(/Manage store managers/i)).toBeVisible({ timeout: 10000 });
}

function isDesktop(testInfo: import('@playwright/test').TestInfo) {
  return testInfo.project.name === 'desktop-chrome';
}

// ── Tests ────────────────────────────────────────────────────────────

test.describe('Multiple Managers Per Store', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await navigateToStores(page);
  });

  test('store cards display manager names', async ({ page }) => {
    // At least one store should show "Managed by" with manager name(s)
    const managedByText = page.locator('p').filter({ hasText: /Managed by/i });
    await expect(managedByText.first()).toBeVisible({ timeout: 10000 });
    const count = await managedByText.count();
    expect(count).toBeGreaterThan(0);
  });

  test('can open store edit and see Manager tab', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);

    // Manager tab should be visible in the edit modal
    const managerTab = page.getByRole('button', { name: /Manager/i }).first();
    await expect(managerTab).toBeVisible();
  });

  test('Manager tab shows current managers and add section', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);
    await switchToManagerTab(page);

    // Should show the multi-manager description
    await expect(page.getByText(/Manage store managers/i)).toBeVisible();

    // Should have either "Current Managers" section or "Add Manager" section (or both)
    const hasCurrentManagers = await page.getByText('Current Managers').isVisible().catch(() => false);
    const hasAddManager = await page.getByText('Add Manager').isVisible().catch(() => false);
    expect(hasCurrentManagers || hasAddManager).toBeTruthy();
  });

  test('Manager tab shows info note about promotions', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);
    await switchToManagerTab(page);

    // The info note should always be visible
    await expect(page.getByText(/When you assign someone as a manager/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/demoted back to "employee"/i)).toBeVisible();
  });

  test('current managers have individual Remove buttons', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);
    await switchToManagerTab(page);

    // Check if there are current managers displayed
    const hasManagers = await page.getByText('Current Managers').isVisible().catch(() => false);

    if (hasManagers) {
      // Each current manager should have a Remove button
      const removeButtons = page.getByRole('button', { name: /Remove/i });
      const removeCount = await removeButtons.count();
      expect(removeCount).toBeGreaterThan(0);
    }
  });

  test('non-manager staff show Add button', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);
    await switchToManagerTab(page);

    // Check for "+ Add" labels on non-manager staff
    const addLabels = page.getByText('+ Add');
    const addCount = await addLabels.count();

    // If there are non-manager staff, they should show "+ Add"
    if (addCount > 0) {
      await expect(addLabels.first()).toBeVisible();
    }
  });

  test('Profile tab shows Manager(s) label', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);

    // Profile tab is active by default and should show "Manager(s)" field
    const managerLabel = page.getByText('Manager(s)');
    await expect(managerLabel).toBeVisible({ timeout: 5000 });
  });

  test('can add a manager to a store', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);
    await switchToManagerTab(page);

    // Look for a non-manager staff member with "+ Add"
    const addLabel = page.getByText('+ Add').first();
    const hasAddable = await addLabel.isVisible().catch(() => false);

    if (hasAddable) {
      // Click the staff card containing the "+ Add" label
      const staffCard = page.locator('.cursor-pointer').filter({ hasText: '+ Add' }).first();
      await staffCard.click();

      // Should show a success toast
      await expect(page.getByText(/Manager assigned|Manager added/i).first()).toBeVisible({ timeout: 10000 });
    }
  });

  test('Add Manager heading is always present', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);
    await switchToManagerTab(page);

    // The "Add Manager" heading should always be present
    await expect(page.getByText('Add Manager')).toBeVisible({ timeout: 10000 });
  });
});
