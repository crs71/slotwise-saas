import { expect, test } from '@playwright/test';
import { fillCustomer, pickFirstFreeSlot, signInAsDemo, watchErrors } from './helpers';

test.describe('owner area (demo account)', () => {
  test('signed-out visitors are sent to the login page', async ({ page }) => {
    await page.goto('/app/bookings');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('owner confirms a new booking request', async ({ page }) => {
    const errors = watchErrors(page);
    await pickFirstFreeSlot(page, /Haircut \+ beard/, 4);
    await fillCustomer(page, 'E2E Confirm Me');
    await page.getByRole('button', { name: 'Request this time' }).click();
    await expect(page.getByText('Request sent')).toBeVisible();

    await signInAsDemo(page);
    await page.goto('/app/bookings?view=upcoming&status=pending');
    const row = page.locator('li', { hasText: 'E2E Confirm Me' }).first();
    await row.getByRole('button', { name: 'Confirm' }).click();
    await expect(page.locator('li', { hasText: 'E2E Confirm Me' })).toHaveCount(0); // left the To confirm list
    await page.goto('/app/bookings?view=upcoming&status=confirmed');
    await expect(page.locator('li', { hasText: 'E2E Confirm Me' }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('owner adds a service, and Reset demo data removes it again', async ({ page }) => {
    await signInAsDemo(page);
    await page.goto('/app/services');
    await page.fill('#new-name', 'E2E Service');
    await page.fill('#new-dur', '25');
    await page.fill('#new-price', '12');
    await page.getByRole('button', { name: 'Add service' }).click();
    await expect(page.getByText('Service added.')).toBeVisible();

    await page.goto('/app/settings');
    await page.getByRole('button', { name: 'Reset demo data' }).click();
    await expect(page.getByText('Demo data reset.')).toBeVisible({ timeout: 30_000 });
    await page.goto('/app/services');
    await expect(page.getByText('E2E Service')).toHaveCount(0);
  });

  test('a daily break hides those times on the booking page until it is turned off', async ({ page }) => {
    const lastOpenDay = async () => {
      await page.goto('/b/demo-barber');
      await page.getByRole('radio', { name: /^Haircut\b/ }).first().click();
      // The last bookable day is past the seeded bookings, so its times are free.
      await page.locator('[role=radiogroup][aria-labelledby=step-day] button:not([disabled])').last().click();
      await page.locator('[role=radiogroup][aria-labelledby=step-time] button').first().waitFor();
    };
    const slot = (t: string) => page.locator('[role=radiogroup][aria-labelledby=step-time]').getByRole('radio', { name: t, exact: true });

    await signInAsDemo(page);
    await page.goto('/app/settings');
    await page.getByRole('checkbox', { name: 'Break' }).check();
    await page.getByLabel('Break starts').fill('12:00');
    await page.getByLabel('Break ends').fill('13:00');
    await page.getByRole('button', { name: 'Save opening hours' }).click();
    await expect(page.getByText('Opening hours saved.')).toBeVisible();

    await lastOpenDay();
    await expect(page.getByText(/Break 12:00–13:00/)).toBeVisible();
    for (const t of ['11:45', '12:00', '12:30', '12:45']) await expect(slot(t)).toHaveCount(0);
    await expect(slot('11:30')).toHaveCount(1);
    await expect(slot('13:00')).toHaveCount(1);

    await page.goto('/app/settings');
    await page.getByRole('checkbox', { name: 'Break' }).uncheck();
    await page.getByRole('button', { name: 'Save opening hours' }).click();
    await expect(page.getByText('Opening hours saved.')).toBeVisible();
    await lastOpenDay();
    await expect(page.getByText(/Break 12:00/)).toHaveCount(0);
    await expect(slot('12:30')).toHaveCount(1);
  });

  test('owner opens and closes a day, and the hours survive a reload', async ({ page }) => {
    await signInAsDemo(page);
    await page.goto('/app/settings');
    const sunday = page.getByRole('checkbox', { name: 'Sunday' });
    await expect(sunday).not.toBeChecked();
    await sunday.check();
    await page.fill('input[name="opens-7"]', '10:00');
    await page.fill('input[name="closes-7"]', '14:00');
    await page.getByRole('button', { name: 'Save opening hours' }).click();
    await expect(page.getByText('Opening hours saved.')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('checkbox', { name: 'Sunday' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Monday' })).toBeChecked(); // other days untouched

    await page.getByRole('checkbox', { name: 'Sunday' }).uncheck();
    await page.getByRole('button', { name: 'Save opening hours' }).click();
    await expect(page.getByText('Opening hours saved.')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('checkbox', { name: 'Sunday' })).not.toBeChecked();
  });

  test('a day off closes that day on the booking page, and removing it opens it again', async ({ page }) => {
    // The next Tuesday in the shop's time zone, 2 to 8 days from now (always open in the demo).
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' }).format(new Date());
    const base = new Date(`${today}T12:00:00Z`);
    let offset = 2;
    while (new Date(base.getTime() + offset * 86_400_000).getUTCDay() !== 2) offset++;
    const date = new Date(base.getTime() + offset * 86_400_000).toISOString().slice(0, 10);

    await signInAsDemo(page);
    await page.goto('/app/settings');
    await page.fill('input[name="starts_on"]', date);
    await page.fill('input[name="note"]', 'E2E closed');
    await page.getByRole('button', { name: 'Add day off' }).click();
    await expect(page.getByText('Day off saved. Customers cannot book on it.')).toBeVisible();
    await expect(page.getByText('E2E closed')).toBeVisible();

    const dayButton = async () => {
      await page.goto('/b/demo-barber');
      await page.getByRole('radio', { name: /Haircut \+ beard/ }).click();
      return page.locator('[role=radiogroup][aria-labelledby=step-day] button').nth(offset);
    };
    await expect(await dayButton()).toBeDisabled();
    // The owner's note never reaches the public page.
    await expect(page.getByText('E2E closed')).toHaveCount(0);

    await page.goto('/app/settings');
    await page.getByRole('button', { name: `Remove day off from ${date}` }).click();
    await expect(page.getByText('E2E closed')).toHaveCount(0);
    await expect(await dayButton()).toBeEnabled();
  });

  test('the private calendar feed lists bookings, and a new link turns the old one off', async ({ page, request }) => {
    await signInAsDemo(page);
    await page.goto('/app/settings');
    const field = page.getByLabel('Private calendar link');
    const oldUrl = new URL(await field.inputValue());
    expect(oldUrl.pathname).toMatch(/^\/calendar\/[0-9a-f-]{36}\.ics$/);

    const res = await request.get(oldUrl.pathname);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('text/calendar');
    const ics = await res.text();
    expect(ics).toContain('X-WR-CALNAME:Demo Barber Studio – Slotwise');
    expect(ics).toMatch(/BEGIN:VEVENT[\s\S]*END:VEVENT/);
    expect(ics).not.toContain('@example.com');
    // Event ids are hashes, not the booking ids behind the customers' cancel links.
    expect(ics).toMatch(/UID:[0-9a-f]{32}@slotwise/);
    expect(ics).not.toMatch(/UID:[0-9a-f]{8}-/);

    await page.getByRole('button', { name: /Make a new link/ }).click();
    await expect(page.getByText('New link made.')).toBeVisible();
    await expect(field).not.toHaveValue(oldUrl.href);
    expect((await request.get(oldUrl.pathname)).status()).toBe(404);
    expect((await request.get(new URL(await field.inputValue()).pathname)).status()).toBe(200);
    expect((await request.get('/calendar/not-a-token.ics')).status()).toBe(404);
  });

  test('owner adds a phone booking, even after closing time, and it cannot overlap', async ({ page }) => {
    await signInAsDemo(page);
    await page.goto('/app/bookings?view=upcoming&status=any');
    const d = new Date();
    d.setDate(d.getDate() + 5);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const name = `E2E Phone ${Date.now() % 100000}`;

    await page.getByText('Add a booking (phone or walk-in)').click();
    await page.getByLabel('Service').selectOption({ label: 'Haircut (30 min)' });
    await page.getByLabel('Day', { exact: true }).fill(iso);
    await page.getByLabel(/^Time/).fill('20:10');
    await page.getByLabel('Customer name').fill(name);
    await page.getByRole('button', { name: 'Add booking' }).click();
    await expect(page.getByText(`Booking added for ${name}, confirmed.`)).toBeVisible();

    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row.getByText('Added by you')).toBeVisible();
    await expect(row.getByText('Confirmed', { exact: true })).toBeVisible();
    await expect(row.getByText(/No email/)).toBeVisible();
    await expect(row.getByText(/20:10/)).toBeVisible();

    // The same time again is refused: the database never allows an overlap.
    // (After a save the form starts fresh, so the day and service are picked again.)
    await page.getByLabel('Service').selectOption({ label: 'Haircut (30 min)' });
    await page.getByLabel('Day', { exact: true }).fill(iso);
    await page.getByLabel(/^Time/).fill('20:20');
    await page.getByLabel('Customer name').fill('E2E Overlap');
    await page.getByRole('button', { name: 'Add booking' }).click();
    await expect(page.getByText('Someone just took this time. Please pick another one.')).toBeVisible();

    // The customer phones again: the owner moves the booking to 21:30.
    await page.reload();
    const mine = page.getByRole('listitem').filter({ hasText: name });
    await mine.locator('summary', { hasText: /^Move/ }).click();
    await mine.getByLabel('New time').fill('21:30');
    await mine.getByRole('button', { name: 'Save the new time' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: name }).getByText(/21:30/)).toBeVisible();
  });

  test('the dashboard lists today’s bookings in the shop’s time zone', async ({ page }) => {
    await signInAsDemo(page);
    await page.goto('/app');
    const today = page.getByRole('region', { name: /^Today, / });
    await expect(today).toBeVisible();
    // Either a list of times (HH:MM) or the empty message, never an error.
    await expect(today.getByText(/^\d{2}:\d{2}$/).first().or(today.getByText('Nothing booked for today.'))).toBeVisible();
    // The demo always has requests waiting: the menu shows how many.
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^Bookings \d+ to confirm$/ })).toBeVisible();
    await today.getByRole('link', { name: 'See the whole week →' }).click();
    await expect(page.getByRole('heading', { name: 'Week', level: 1 })).toBeVisible();
  });

  test('the week view shows the shop\'s week day by day', async ({ page }) => {
    await signInAsDemo(page);
    await page.goto('/app/bookings');
    await page.getByRole('link', { name: 'Week view' }).click();
    await expect(page.getByRole('heading', { name: 'Week', level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();
    const days = page.getByRole('list').first().locator('> li');
    await expect(days).toHaveCount(7);
    // The demo shop does not open on Sundays.
    await expect(days.last()).toContainText('Closed');
    await expect(page.getByRole('listitem', { name: /, today: \d+ booking/ })).toHaveCount(1);
    // The arrows move a whole week; "This week" comes back to today.
    await page.getByRole('link', { name: 'Next week →' }).click();
    await expect(page).toHaveURL(/start=\d{4}-\d{2}-\d{2}/);
    await expect(page.getByRole('listitem', { name: /, today:/ })).toHaveCount(0);
    await expect(page.getByText(/: \d+ bookings?/)).toBeVisible();
    await page.getByRole('link', { name: 'This week' }).click();
    await expect(page.getByRole('listitem', { name: /, today:/ })).toHaveCount(1);
  });

  test('owner keeps a private note on a booking', async ({ page, request }) => {
    await signInAsDemo(page);
    await page.goto('/app/bookings?view=upcoming&status=any');
    const row = page.getByRole('listitem').filter({ hasText: /@example\.com/ }).first();
    const who = (await row.locator('p.font-medium').first().textContent())?.split(' · ')[0].trim() ?? '';
    const mine = page.getByRole('listitem').filter({ hasText: who }).first();
    await mine.getByText('Add a note').click();
    await mine.getByLabel('Private note').fill('Prefers a short fade');
    await mine.getByRole('button', { name: 'Save note' }).click();
    await expect(mine.getByText('Note saved.')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Note: Prefers a short fade')).toBeVisible();
    // The note travels to the week view (and so to the printed week).
    await page.goto('/app/bookings/week');
    if (await page.getByText('Prefers a short fade').count() === 0) await page.getByRole('link', { name: 'Next week →' }).click();
    await expect(page.getByText('Prefers a short fade')).toBeVisible();
    // ...but never to the calendar feed.
    await page.goto('/app/settings');
    const feed = new URL(await page.getByLabel('Private calendar link').inputValue());
    expect(await (await request.get(feed.pathname)).text()).not.toContain('short fade');
    await page.goto('/app/bookings?view=upcoming&status=any');
    // Emptying the field removes it.
    const again = page.getByRole('listitem').filter({ hasText: 'Note: Prefers a short fade' });
    await again.getByText('Edit note').click();
    await again.getByLabel('Private note').fill('');
    await again.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByText('Note removed.')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Note: Prefers a short fade')).toHaveCount(0);
  });

  test('owner searches the bookings by customer name', async ({ page }) => {
    await signInAsDemo(page);
    await page.goto('/app/bookings?view=all&status=any');
    await page.getByRole('searchbox', { name: 'Search by name or email' }).fill('maria ionescu');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page).toHaveURL(/q=maria/);
    const rows = page.getByRole('listitem').filter({ hasText: /@example\.com|No email/ });
    await expect(rows.first()).toContainText('Maria Ionescu');
    for (const text of await rows.allTextContents()) expect(text).toContain('Maria Ionescu');
    await page.getByRole('searchbox', { name: 'Search by name or email' }).fill('nobody-like-this');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByText('No bookings match “nobody-like-this” with these filters.')).toBeVisible();
  });

  test('owner exports the bookings as CSV', async ({ page }) => {
    await signInAsDemo(page);
    await page.goto('/app/bookings');
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Export CSV' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('demo-barber-bookings.csv');
    let text = '';
    for await (const chunk of await file.createReadStream()) text += chunk;
    const lines = text.replace(/^\uFEFF/, '').trim().split('\r\n');
    expect(lines[0]).toBe('Date and time (Europe/Bucharest),Status,Customer,Email,Service,Minutes,Price (EUR),Moved by customer on (Europe/Bucharest),Added by you,Note');
    expect(lines.length).toBeGreaterThan(10);
    expect(lines[1]).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2},(pending|confirmed|cancelled),/);
  });

  test('signed-out visitors cannot download the export', async ({ request }) => {
    const res = await request.get('/app/bookings/export', { maxRedirects: 0 });
    expect(res.status()).toBeGreaterThanOrEqual(300);
    expect(res.status()).toBeLessThan(400);
    expect(res.headers()['content-type'] ?? '').not.toContain('text/csv');
  });

  test('the plan card shows the Free limit and the upgrade path', async ({ page }) => {
    await signInAsDemo(page);
    await page.goto('/app/settings');
    await expect(page.getByRole('heading', { name: /Plan: (Free|Pro)/ })).toBeVisible();
    const billingOn = Boolean(process.env.STRIPE_SECRET_KEY);
    if (!billingOn) {
      await expect(page.getByRole('button', { name: /payments off/ })).toBeDisabled();
    } else {
      await expect(page.getByText('4242 4242 4242 4242')).toBeVisible();
    }
  });

  test('upgrade to Pro opens Stripe Checkout (needs Stripe test keys)', async ({ page }) => {
    test.skip(!process.env.STRIPE_SECRET_KEY, 'Stripe test keys are not set');
    await signInAsDemo(page);
    await page.goto('/app/settings');
    await page.getByRole('button', { name: /Upgrade to Pro/ }).click();
    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 });
  });

  test('owner signs out', async ({ page }) => {
    await signInAsDemo(page);
    await page.getByRole('button', { name: 'Sign out' }).last().click();
    await page.waitForURL(/\/login/);
    await page.goto('/app');
    await expect(page).toHaveURL(/\/login$/);
  });
});
