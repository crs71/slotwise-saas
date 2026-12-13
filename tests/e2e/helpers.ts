import { expect, type Page } from '@playwright/test';

export const DEMO = { email: 'demo@slotwise.test', password: 'slotwise-demo' };

/** Opens the demo booking page and picks a service, a day and the first free time. */
export async function pickFirstFreeSlot(page: Page, service = /Haircut \+ beard/, dayIndex = 2) {
  await page.goto('/b/demo-barber');
  await expect(page.getByRole('heading', { level: 1, name: 'Demo Barber Studio' })).toBeVisible();
  await page.getByRole('radio', { name: service }).click();
  // Nothing may widen the page (on a phone the layout viewport grows to fit it).
  expect(await page.evaluate(() => window.innerWidth === document.documentElement.clientWidth)).toBe(true);
  await page.locator('[role=radiogroup][aria-labelledby=step-day] button:not([disabled])').nth(dayIndex).click();
  const slot = page.locator('[role=radiogroup][aria-labelledby=step-time] button').first();
  await expect(slot).toBeVisible();
  const label = (await slot.textContent())?.trim() ?? '';
  await slot.click();
  return label;
}

export async function fillCustomer(page: Page, name: string, email = `e2e+${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`) {
  await page.fill('#name', name);
  await page.fill('#email', email);
}

export async function signInAsDemo(page: Page) {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Fill in the demo account' }).click();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/app');
  await expect(page.getByText('Bookings per week')).toBeVisible();
}

/** Collects uncaught errors and console errors so a test can assert there were none. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}
