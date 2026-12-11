import { expect, test } from '@playwright/test';

test.describe('RoveIndia Phase 10 End-to-End User Journeys', () => {
  test('Journey 1: Register → Explore → Save destination → View saved items', async ({ page }) => {
    const email = `j1.${Date.now()}@example.com`;
    await page.goto('/register');

    await page.fill('input[name="name"]', 'Aarav Explorer');
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', 'Password123');
    await page.fill('input[name="confirmPassword"]', 'Password123');
    await page.getByRole('button', { name: /Create account/i }).click();

    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByRole('heading', { name: /Aarav Explorer/i })).toBeVisible();

    await page.goto('/explore');
    const firstSave = page.getByRole('button', { name: /Save to saved/i }).first();
    await expect(firstSave).toBeEnabled();
    await firstSave.click();
    await expect(page.getByRole('button', { name: /Remove from saved/i }).first()).toBeVisible();

    await page.goto('/saved');
    await expect(page.locator('.saved-card, .destination-card, article').first()).toBeVisible();
  });

  test('Journey 2: Login → Create AI itinerary → Edit itinerary → Save trip → View trip', async ({ page }) => {
    const email = `j2.${Date.now()}@example.com`;
    await page.goto('/register');
    await page.fill('input[name="name"]', 'Kavya Planner');
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', 'Password123');
    await page.fill('input[name="confirmPassword"]', 'Password123');
    await page.getByRole('button', { name: /Create account/i }).click();
    await expect(page).toHaveURL(/\/profile/);

    await page.goto('/planner');
    await page.fill('input[name="destination"]', 'Rajasthan');
    await page.fill('input[name="days"]', '2');
    await page.getByRole('button', { name: /Generate My Itinerary/i }).click();

    await expect(page.getByText('E2E Rajasthan Heritage Journey')).toBeVisible();
    await page.getByRole('link', { name: /Edit & View in My Trips/i }).click();
    await expect(page).toHaveURL(/\/trips\/[a-f0-9]+/);

    // Edit itinerary by adding a custom activity and saving changes
    await page.getByRole('button', { name: 'Edit Itinerary' }).click();
    await page.getByRole('button', { name: /Add activity/i }).first().click();
    await page.getByPlaceholder(/Nahargarh Fort Sunset/i).fill('Chokhi Dhani Evening');
    await page.getByRole('button', { name: /Add to Day 1/i }).click();
    await page.getByRole('button', { name: 'Save Changes' }).click();

    await expect(page.getByText('Chokhi Dhani Evening')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Chokhi Dhani Evening')).toBeVisible();
  });

  test('Journey 3: Login → Update profile → Logout → Login again', async ({ page }) => {
    const email = `j3.${Date.now()}@example.com`;
    await page.goto('/register');
    await page.fill('input[name="name"]', 'Rohan Initial');
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', 'Password123');
    await page.fill('input[name="confirmPassword"]', 'Password123');
    await page.getByRole('button', { name: /Create account/i }).click();
    await expect(page).toHaveURL(/\/profile/);

    await page.getByRole('button', { name: /Edit profile/i }).click();
    await page.getByLabel('Name', { exact: true }).fill('Rohan Updated');
    await page.getByLabel('About you').fill('Passionate heritage & mountain traveler');
    await page.getByRole('button', { name: /Save Profile/i }).click();
    await expect(page.getByText('Passionate heritage & mountain traveler')).toBeVisible();

    await page.getByRole('button', { name: /Log out|Sign out/i }).first().click();
    await expect(page).toHaveURL(/\/login/);

    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', 'Password123');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByRole('heading', { name: /Rohan Updated/i })).toBeVisible();
    await expect(page.getByText('Passionate heritage & mountain traveler')).toBeVisible();
  });

  test('Journey 4: Admin login → Add destination → Verify destination appears in Explore', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e.admin@example.com');
    await page.fill('input[name="password"]', 'AdminPass123');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/profile/);

    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'RoveIndia Control Center' })).toBeVisible();

    await page.getByRole('tab', { name: 'Destinations' }).click();
    await page.getByRole('button', { name: '+ Add Destination' }).click();

    const modal = page.getByRole('dialog');
    const modalInputs = modal.locator('input, select, textarea');
    await modalInputs.nth(0).fill('Playwright E2E Stepwell');
    await modalInputs.nth(1).selectOption('rajasthan');
    await modalInputs.nth(2).fill('Jaipur');
    await modalInputs.nth(3).fill('Heritage');
    await modalInputs.nth(4).fill('26.9255');
    await modalInputs.nth(5).fill('75.8236');
    await modal.locator('textarea').first().fill('Newly added destination from Playwright Admin E2E test.');
    await modal.getByRole('button', { name: 'Save Destination' }).click();

    await expect(page.locator('table').getByText('Playwright E2E Stepwell')).toBeVisible();

    await page.goto('/explore');
    await page.fill('input[placeholder*="Search places"]', 'Playwright E2E Stepwell');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByRole('heading', { name: 'Playwright E2E Stepwell', exact: true })).toBeVisible();
  });

  test('Journey 5: Budget estimator, AI chat, Explore Leaflet map & mobile viewport responsiveness', async ({ page }) => {
    const email = `j5.${Date.now()}@example.com`;
    await page.goto('/register');
    await page.fill('input[name="name"]', 'Mobile Traveler');
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', 'Password123');
    await page.fill('input[name="confirmPassword"]', 'Password123');
    await page.getByRole('button', { name: /Create account/i }).click();
    await expect(page).toHaveURL(/\/profile/);

    // Quick budget estimator on /planner
    await page.goto('/planner');
    await page.fill('input[name="destination"]', 'Rajasthan');
    await page.getByRole('button', { name: 'Quick Budget Check' }).click();
    await expect(page.getByText(/Estimated Baseline:/i)).toBeVisible();

    // AI Chat on /assistant
    await page.goto('/assistant');
    await page.fill('#assistant-input', 'Suggest historical places in Maharashtra');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText(/Ajanta Caves/i).first()).toBeVisible();

    // Mobile responsiveness & Leaflet map render check at 375x812
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/explore');
    await expect(page.locator('.bv-map-canvas')).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
