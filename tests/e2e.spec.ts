import { expect, test, type Page } from '@playwright/test';

// The model is replaced by fixed replies so the tests use no quota.
const model = (page: Page, status: number, items: object[] = []) =>
  page.route('**/api/extract', (route) => route.fulfill({ status, json: { items } }));

async function reviewExample(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Use an example' }).click();
  await page.getByRole('button', { name: 'Review request' }).click();
}

test('paste, review, edit and reload', async ({ page }) => {
  await model(page, 200, [
    { decision: 'features', quote: 'send an order request', label: 'Order request', status: 'confirmed' },
  ]);
  await reviewExample(page);
  await expect(page.getByText('AI-assisted review')).toBeVisible();
  await page.getByRole('button', { name: 'Brief', exact: true }).click();
  await expect(page.locator('#b-features')).toHaveValue('“send an order request”');
  await page.locator('#b-hosting').fill('Client has a domain');
  await page.reload();
  await page.getByRole('button', { name: 'Brief', exact: true }).click();
  await expect(page.locator('#b-hosting')).toHaveValue('Client has a domain');
  await expect(page.getByText('Edited by you')).toBeVisible();
});

test('a failed model call leaves a partial review', async ({ page }) => {
  await model(page, 502);
  await reviewExample(page);
  await expect(page.getByText('could not be reached')).toBeVisible();
  await expect(page.locator('#b-exclusions')).toHaveValue('“No online payment”');
});

test('selecting a finding highlights its words', async ({ page }) => {
  await model(page, 502);
  await reviewExample(page);
  await page.locator('.finding', { hasText: 'No online payment' }).click();
  await expect(page.locator('mark.is-selected')).toHaveText('No online payment');
});

test('unrelated text produces no brief', async ({ page }) => {
  await model(page, 200);
  await page.goto('/');
  await page.getByRole('textbox').fill('The weather was pleasant yesterday.');
  await page.getByRole('button', { name: 'Review request' }).click();
  await expect(page.getByText('no brief has been made')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Brief', exact: true })).toHaveCount(0);
});

test('short and long input cannot be submitted', async ({ page }) => {
  await page.goto('/');
  const submit = page.getByRole('button', { name: 'Review request' });
  await page.getByRole('textbox').fill('hello');
  await expect(submit).toBeDisabled();
  await page.getByRole('textbox').fill('a'.repeat(4001));
  await expect(submit).toBeDisabled();
});

test('deleting removes the saved review', async ({ page }) => {
  await model(page, 502);
  await reviewExample(page);
  await page.getByRole('button', { name: 'Delete saved review' }).click();
  await page.reload();
  await expect(page.getByRole('textbox')).toBeEmpty();
});

test('a missing room on the plan shows its question and can edit it', async ({ page }) => {
  await model(page, 502);
  await reviewExample(page);
  await page.getByRole('button', { name: 'Hosting and domain Missing' }).click();
  await expect(page.getByText('Do you already have a domain or hosting?').first()).toBeVisible();
  await page.getByRole('button', { name: 'Edit question' }).click();
  await expect(page.locator('#q-hosting')).toBeFocused();
});

test('changing a label updates the brief', async ({ page }) => {
  await model(page, 502);
  await reviewExample(page);
  await page
    .locator('.findings li', { hasText: 'Budget' })
    .getByRole('button', { name: 'Mark as confirmed' })
    .click();
  await page.getByRole('button', { name: 'Brief', exact: true }).click();
  await expect(page.locator('#b-budget')).toHaveValue('“Budget is around ₹15,000”');
});

test('opening the site again starts empty', async ({ page, context }) => {
  await model(page, 502);
  await reviewExample(page);
  const again = await context.newPage();
  await again.goto('/');
  await expect(again.getByRole('textbox')).toBeEmpty();
});
