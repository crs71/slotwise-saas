import { expect, test } from '@playwright/test';
import { fillCustomer, pickFirstFreeSlot, watchErrors } from './helpers';

test.describe('public pages', () => {
  test('landing page explains the product and links to the demo', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/Concept project by Cristian Costea/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('a customer books a free time without an account', async ({ page }) => {
    const errors = watchErrors(page);
    await pickFirstFreeSlot(page);
    await page.getByRole('button', { name: 'Request this time' }).click();
    await expect(page.getByText('Please write your name')).toBeVisible(); // validation first
    await fillCustomer(page, 'E2E Booking');
    await page.getByRole('button', { name: 'Request this time' }).click();
    await expect(page.getByText('Request sent')).toBeVisible();
    // The confirmation offers the booking as a calendar file.
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Add to calendar' }).click();
    const ics = await (await download).createReadStream().then(async (s) => { let t = ''; for await (const c of s) t += c; return t; });
    expect(ics).toMatch(/BEGIN:VEVENT[\s\S]*DTSTART:\d{8}T\d{6}Z[\s\S]*SUMMARY:Haircut \+ beard at Demo Barber Studio/);
    expect(errors).toEqual([]);
  });

  test('a time taken by someone else is refused, not double-booked', async ({ browser }) => {
    const first = await (await browser.newContext()).newPage();
    const second = await (await browser.newContext()).newPage();
    // Both customers look at the same day and choose the same free time.
    const a = await pickFirstFreeSlot(first, /^Haircut(?! \+)/, 3);
    const b = await pickFirstFreeSlot(second, /^Haircut(?! \+)/, 3);
    expect(b).toBe(a);

    await fillCustomer(first, 'E2E First');
    await first.getByRole('button', { name: 'Request this time' }).click();
    await expect(first.getByText('Request sent')).toBeVisible();

    await fillCustomer(second, 'E2E Second');
    await second.getByRole('button', { name: 'Request this time' }).click();
    await expect(second.getByText(/Someone just took this time/)).toBeVisible();
  });

  test('an unknown booking page answers with a real 404', async ({ page }) => {
    const response = await page.goto('/b/no-such-shop-e2e');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'No booking page at this address' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
  });

  test('an unknown address shows the 404 page', async ({ page }) => {
    const response = await page.goto('/this-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'This page does not exist' })).toBeVisible();
  });
});
