import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signInAsDemo } from './helpers';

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

  test('owner pages', async ({ page }) => {
    await signInAsDemo(page);
    for (const path of ['/app', '/app/bookings', '/app/services', '/app/settings']) {
      await page.goto(path);
      await expectNoViolations(page);
    }
  });
});
