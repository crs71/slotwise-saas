import { expect, test } from '@playwright/test';
import { fillCustomer, pickFirstFreeSlot, signInAsDemo, watchErrors } from './helpers';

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
    await expect(page.getByText('Please write your name')).toBeVisible(); // checked on the server, before booking
    await expect(page.getByText('Please write a valid email address.')).toBeVisible();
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

  test('a customer cancels their own booking from the private link', async ({ page }) => {
    const label = await pickFirstFreeSlot(page, /Haircut \+ beard/, 4);
    await fillCustomer(page, 'E2E Cancel Me');
    await page.getByRole('button', { name: 'Request this time' }).click();
    await expect(page.getByText('Request sent')).toBeVisible();
    await page.getByRole('link', { name: 'See or cancel your booking' }).click();
    await expect(page).toHaveURL(/\/booking\/[0-9a-f-]{36}$/);
    await expect(page.getByText('Waiting for the shop to confirm')).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
    await page.getByRole('button', { name: 'Cancel this booking' }).click();
    await expect(page.getByText('This booking is cancelled. The time is free again for other customers.')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancel this booking' })).toHaveCount(0);

    // The freed time is offered again on the booking page.
    const again = await pickFirstFreeSlot(page, /Haircut \+ beard/, 4);
    expect(again).toBe(label);
  });

  test('a customer moves their own booking to another free time', async ({ page }) => {
    const name = `E2E Move Me ${Date.now() % 100000}`;
    await pickFirstFreeSlot(page, /Kids cut/, 2);
    await fillCustomer(page, name);
    await page.getByRole('button', { name: 'Request this time' }).click();
    await expect(page.getByText('Request sent')).toBeVisible();
    await page.getByRole('link', { name: 'See or cancel your booking' }).click();
    await expect(page).toHaveURL(/\/booking\/[0-9a-f-]{36}$/);

    // A weekday 8 to 10 days ahead (never a Sunday, never the demo day off at +12).
    const d = new Date();
    d.setDate(d.getDate() + 8);
    while (d.getDay() === 0) d.setDate(d.getDate() + 1);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    await page.getByText('Change the time').click();
    await page.getByLabel('New day').fill(iso);
    const first = page.getByRole('group', { name: /New time/ }).getByRole('button').first();
    await expect(first).toBeVisible();
    const hhmm = (await first.textContent())!.trim();
    await first.click();
    await page.getByRole('button', { name: 'Move my booking' }).click();
    await expect(page.getByText('Your booking is moved. The shop will confirm the new time.')).toBeVisible();

    await page.reload();
    await expect(page.getByText('Waiting for the shop to confirm')).toBeVisible();
    await expect(page.getByText(new RegExp(`${d.getDate()}.*${hhmm}`))).toBeVisible();

    // The owner sees that the customer moved it.
    await signInAsDemo(page);
    await page.goto('/app/bookings?view=upcoming&status=pending');
    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row.getByText('Moved by customer')).toBeVisible();
  });

  test('an unknown or malformed booking link answers with a 404', async ({ page }) => {
    expect((await page.goto('/booking/5107e15e-0000-4000-8000-00000000dead'))?.status()).toBe(404);
    expect((await page.goto('/booking/not-a-uuid'))?.status()).toBe(404);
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
