import { expect, test } from '@playwright/test';

test('golden local TEST workflow renders instruction, approval, and 5/5 verification', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reset baseline' }).click();
  await page.getByRole('button', { name: 'Inject fault' }).click();
  await page.getByRole('button', { name: 'Start inspection' }).click();

  await expect(page.getByText('MISMATCH_FOUND', { exact: true })).toBeVisible();
  await expect(page.getByText('Original Slack instruction', { exact: true })).toBeVisible();
  await expect(page.getByText('$2,610.00', { exact: true })).toBeVisible();
  await expect(page.getByText('2 findings', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Preview plan' }).click();
  await expect(page.getByText('APPROVAL_PENDING', { exact: true })).toBeVisible();
  await page.getByLabel('Configured reviewer token').fill('local-test-reviewer');
  await page.getByRole('button', { name: 'Record reviewer approval' }).click();
  await expect(page.getByText('APPROVED', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Execute and verify' }).click();
  await expect(page.getByText('VERIFIED', { exact: true })).toBeVisible();
  await expect(page.getByText('5/5 passed', { exact: false })).toBeVisible();
});
