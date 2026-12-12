import { expect, test } from '@playwright/test';

test('dashboard navigation, search, and persisted dark mode', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome back, Alex.' })).toBeVisible();
  await page.getByRole('button', { name: 'Search workspace' }).click();
  await page.getByRole('searchbox').fill('Calendar');
  await page.getByRole('button', { name: 'Calendar Page' }).click();
  await expect(page.getByRole('heading', { name: 'Calendar', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('registers a player, validates the guardian requirement, assigns a roster and persists the entry', async ({ page }) => {
  await page.goto('/players');
  await page.getByRole('button', { name: 'Register player' }).click();
  const form = page.getByRole('dialog', { name: 'Register a player' });
  await form.getByLabel('Full name').fill('Jamie Testfield');
  const season = await page.evaluate(() => new Date().getFullYear() - (new Date().getMonth() < 6 ? 1 : 0));
  await form.getByLabel('Date of birth').fill(`${season - 10}-02-19`);
  await form.getByLabel('Nationality').fill('Lebanon');
  await form.getByLabel('Playing position').selectOption('Midfielder');
  await form.getByLabel('Primary team').selectOption({ label: 'U12 Academy' });
  await form.getByLabel('Jersey number').fill('61');
  await form.getByRole('button', { name: 'Register player' }).click();
  await expect(form.getByText('Select a guardian for a player under 18.')).toBeVisible();
  await form.getByLabel('Guardian links').selectOption('g-2');
  await form.getByRole('button', { name: 'Register player' }).click();
  await expect(form).toBeHidden();
  await page.reload();
  await page.getByRole('searchbox', { name: 'Search players' }).fill('Jamie Testfield');
  await expect(page.getByRole('row').filter({ hasText: 'Jamie Testfield' })).toContainText('U12 Academy');
});

test('records attendance and a new evaluation', async ({ page }) => {
  await page.goto('/attendance?session=tr-6');
  const attendance = page.getByRole('dialog', { name: 'Session attendance' });
  await attendance.getByRole('button', { name: 'Mark all present' }).click();
  await attendance.getByRole('button', { name: 'Save attendance' }).click();
  await expect(page.getByText('Attendance saved', { exact: true })).toBeVisible();
  await attendance.getByRole('button', { name: 'Close dialog' }).click();
  await page.goto('/development?player=p-2');
  await page.getByRole('button', { name: 'New evaluation' }).click();
  const evaluation = page.getByRole('dialog', { name: 'New player evaluation' });
  const scores = evaluation.getByRole('spinbutton');
  for (const score of await scores.all()) await score.fill('8');
  await evaluation.getByLabel('Coach feedback').fill('Maintained possession during small-sided games.');
  await evaluation.getByRole('button', { name: 'Save evaluation' }).click();
  await expect(page.getByText('Maintained possession during small-sided games.')).toBeVisible();
});

test('schedules a training and rejects an overlapping facility booking', async ({ page }) => {
  await page.goto('/calendar');
  const schedule = page.getByRole('button', { name: 'Schedule event' });
  const start = await page.evaluate(() => {
    const date = new Date();
    date.setDate(date.getDate() + 16);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  });
  await schedule.click();
  const dialog = page.getByRole('dialog', { name: 'Schedule event' });
  await dialog.getByLabel('Event name').fill('Technical practice for test');
  await dialog.getByRole('combobox', { name: 'Team', exact: true }).selectOption({ label: 'U14 Academy' });
  await dialog.getByLabel('Coach').selectOption({ label: 'Daniel Brooks' });
  await dialog.getByLabel('Start time').fill(`${start}T16:00`);
  await dialog.getByLabel('End time').fill(`${start}T17:30`);
  await dialog.getByLabel('Facility').selectOption({ label: 'Main Pitch' });
  await dialog.getByRole('button', { name: 'Schedule event' }).click();
  await expect(page.getByText('Event scheduled', { exact: true })).toBeVisible();
  await expect(dialog).toBeHidden();
  await schedule.click();
  await dialog.getByLabel('Event type').selectOption('Booking');
  await dialog.getByLabel('Event name').fill('Competing facility booking');
  await dialog.getByLabel('Start time').fill(`${start}T16:30`);
  await dialog.getByLabel('End time').fill(`${start}T18:00`);
  await dialog.getByLabel('Facility').selectOption({ label: 'Main Pitch' });
  await dialog.getByRole('button', { name: 'Schedule event' }).click();
  await expect(page.getByText('This time conflicts with Technical practice for test.')).toBeVisible();
  await expect(dialog).toBeVisible();
});

test('records a partial payment and opens a printable receipt', async ({ page }) => {
  await page.goto('/finance?invoice=inv-0');
  await page.getByRole('button', { name: 'Record payment' }).click();
  const payment = page.getByRole('dialog', { name: 'Record payment' });
  await payment.getByLabel('Amount (USD)').fill('25.50');
  await payment.getByRole('button', { name: 'Record payment' }).click();
  await expect(page.getByText('$25.50 · Cash')).toBeVisible();
  await expect(page.getByText('$64.50', { exact: true }).last()).toBeVisible();
  await page.getByRole('button', { name: 'Receipt', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Payment receipt' }).getByRole('button', { name: 'Print receipt' })).toBeVisible();
});

test('guardian sign-in limits navigation and direct route access', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Parent / Guardian' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back, Carmen.' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Players', exact: true })).toHaveCount(0);
  await page.goto('/players/p-3');
  await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible();
  await page.goto('/profile');
  await expect(page.getByRole('combobox', { name: 'Linked player' }).locator('option')).toHaveCount(2);
});

test('mobile workspace navigation fits a 390px screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Players' }).click();
  await expect(page.getByRole('heading', { name: 'Players', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
