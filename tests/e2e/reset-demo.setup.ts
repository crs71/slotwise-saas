import { expect, test as setup } from '@playwright/test';
import { signInAsDemo } from './helpers';

// Every run starts from fresh demo data, so earlier runs cannot fill the
// Free plan's monthly limit and make the booking tests fail.
setup('reset demo data', async ({ page }) => {
  await signInAsDemo(page);
  await page.goto('/app/settings');
  await page.getByRole('button', { name: 'Reset demo data' }).click();
  await expect(page.getByText('Demo data reset.')).toBeVisible({ timeout: 30_000 });
});
