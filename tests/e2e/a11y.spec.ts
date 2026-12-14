import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fillCustomer, pickFirstFreeSlot, signInAsDemo } from './helpers';

// axe-core checks contrast, labels, roles, landmarks and headings (WCAG 2.1 A and AA).
async function expectNoViolations(page: Page) {
  await page.waitForLoadState('networkidle');
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const summary = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(summary).toEqual([]);
}

test.describe('accessibility', () => {
  for (const path of ['/', '/b/demo-barber', '/login', '/signup', '/b/no-such-shop']) {
    test(`public page ${path}`, async ({ page }) => {
      await page.goto(path);
      await expectNoViolations(page);
    });
  }

  test('private booking page, with the "Change the time" form open', async ({ page }) => {
    await pickFirstFreeSlot(page, /Beard trim/, 3);
    await fillCustomer(page, 'E2E Axe Check');
    await page.getByRole('button', { name: 'Request this time' }).click();
    await page.getByRole('link', { name: 'See or cancel your booking' }).click();
    await expect(page).toHaveURL(/\/booking\/[0-9a-f-]{36}$/);
    await expectNoViolations(page);
    const d = new Date();
    d.setDate(d.getDate() + 8);
    while (d.getDay() === 0) d.setDate(d.getDate() + 1);
    await page.getByText('Change the time').click();
    await page.getByLabel('New day').fill(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    await page.getByRole('group', { name: /New time/ }).getByRole('button').first().click();
    await expectNoViolations(page);
  });

  test('owner pages', async ({ page }) => {
    await signInAsDemo(page);
    for (const path of ['/app', '/app/bookings', '/app/bookings/week', '/app/services', '/app/settings']) {
      await page.goto(path);
      await expectNoViolations(page);
    }
  });
});
