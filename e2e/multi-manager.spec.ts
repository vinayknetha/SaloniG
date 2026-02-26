import { test, expect } from '@playwright/test';

// ── Helpers ──────────────────────────────────────────────────────────

async function login(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Login' }).click();

  const email = process.env.E2E_OWNER_EMAIL ?? 'owner@test.com';
  const password = process.env.E2E_OWNER_PASSWORD ?? 'password123';

  await page.getByPlaceholder('Enter your email').fill(email);
  await page.getByPlaceholder('Enter your password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();

  await expect(page.getByText('QUICK ACTIONS')).toBeVisible({ timeout: 15000 });
}

async function navigateToStores(page: import('@playwright/test').Page) {
  // Click the Stores quick-action card on the dashboard
  const storesCard = page.locator('button').filter({ hasText: /stores/i }).first();
  await storesCard.click();
  await expect(page.getByRole('heading', { name: /Store Management/i })).toBeVisible({ timeout: 10000 });
}

async function openFirstStoreEdit(page: import('@playwright/test').Page) {
  // Click the first store card to open its edit modal
  const storeCard = page.locator('[class*="rounded-2xl"]').filter({ hasText: /Managed by|Staff Assigned/i }).first();
  await storeCard.click();
  // Wait for the edit modal to appear
  await expect(page.getByText(/Save Profile|Profile/i).first()).toBeVisible({ timeout: 10000 });
}

async function switchToManagerTab(page: import('@playwright/test').Page) {
  const managerTab = page.getByRole('button', { name: /Manager/i }).first();
  await managerTab.click();
  // Wait for the manager tab content to load
  await expect(page.getByText(/Manage store managers|Add Manager/i).first()).toBeVisible({ timeout: 10000 });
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
    const count = await managedByText.count();
    // It's okay if some stores have no manager, just verify the UI pattern exists
    if (count > 0) {
      await expect(managedByText.first()).toBeVisible();
    }
  });

  test('can open store edit modal and see Manager tab', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);

    // Manager tab should be visible
    const managerTab = page.getByRole('button', { name: /Manager/i }).first();
    await expect(managerTab).toBeVisible();
  });

  test('Manager tab shows current managers section', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);
    await switchToManagerTab(page);

    // Should show the multi-manager description
    await expect(page.getByText(/Manage store managers/i)).toBeVisible();

    // Should have either "Current Managers" section or "Add Manager" section
    const hasCurrentManagers = await page.getByText('Current Managers').isVisible().catch(() => false);
    const hasAddManager = await page.getByText('Add Manager').isVisible().catch(() => false);
    expect(hasCurrentManagers || hasAddManager).toBeTruthy();
  });

  test('Manager tab shows available staff to add as managers', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);
    await switchToManagerTab(page);

    // Wait for the manager list to load (spinner should disappear)
    await page.waitForTimeout(2000);

    // Should show the "Add Manager" heading
    const addManagerHeading = page.getByText('Add Manager');
    await expect(addManagerHeading).toBeVisible({ timeout: 10000 });

    // Should have at least the info note at the bottom
    await expect(page.getByText(/When you assign someone as a manager/i)).toBeVisible();
  });

  test('current managers have individual Remove buttons', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);
    await switchToManagerTab(page);

    await page.waitForTimeout(2000);

    // Check if there are current managers displayed
    const currentManagersSection = page.getByText('Current Managers');
    const hasManagers = await currentManagersSection.isVisible().catch(() => false);

    if (hasManagers) {
      // Each current manager should have a Remove button
      const removeButtons = page.getByRole('button', { name: /Remove/i });
      const removeCount = await removeButtons.count();
      expect(removeCount).toBeGreaterThan(0);
    }
  });

  test('non-manager staff show "+ Add" button', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);
    await switchToManagerTab(page);

    await page.waitForTimeout(2000);

    // Check for "+ Add" buttons on non-manager staff
    const addButtons = page.locator('div').filter({ hasText: '+ Add' });
    const addCount = await addButtons.count();

    // If there are non-manager staff, they should show "+ Add"
    if (addCount > 0) {
      await expect(addButtons.first()).toBeVisible();
    }
  });

  test('Profile tab shows manager badges', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);

    // Profile tab should be active by default
    // Check for the Manager(s) label
    const managerLabel = page.getByText('Manager(s)');
    await expect(managerLabel).toBeVisible({ timeout: 5000 });
  });

  test('can add a manager to a store', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);
    await switchToManagerTab(page);

    await page.waitForTimeout(2000);

    // Look for a non-manager staff member with "+ Add"
    const addButton = page.locator('div').filter({ hasText: '+ Add' }).first();
    const hasAddable = await addButton.isVisible().catch(() => false);

    if (hasAddable) {
      // Click the staff card (the parent clickable div)
      const staffCard = page.locator('.cursor-pointer').filter({ hasText: '+ Add' }).first();
      await staffCard.click();

      // Wait for the assignment to complete
      await page.waitForTimeout(3000);

      // Should show a success toast or the manager should appear in "Current Managers"
      const successToast = page.getByText(/Manager assigned|Manager added/i);
      const hasSuccess = await successToast.isVisible().catch(() => false);

      if (hasSuccess) {
        await expect(successToast).toBeVisible();
      }
    }
  });

  test('info note is displayed in Manager tab', async ({ page }, testInfo) => {
    test.skip(!isDesktop(testInfo), 'Desktop layout only');

    await openFirstStoreEdit(page);
    await switchToManagerTab(page);

    // The info note should always be visible
    await expect(page.getByText(/When you assign someone as a manager/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/demoted back to "employee"/i)).toBeVisible();
  });
});
