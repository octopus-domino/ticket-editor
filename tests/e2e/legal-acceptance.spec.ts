import { expect, test } from '@playwright/test';

const editions = [
  { id: '148d3770-f834-4328-aa8e-6b1856bbcab1', version: '1.0', contentHash: '1'.repeat(64) },
  { id: '148d3770-f834-4328-aa8e-6b1856bbcab2', version: '2.0', contentHash: '2'.repeat(64) },
] as const;

test('registration requires re-confirmation after a version change and keeps form data', async ({ page }) => {
  let index = 0;
  let submissions = 0;
  await page.route('**/api/auth/refresh', route => route.fulfill({ status: 401 }));
  await page.route('**/api/legal/config', route => route.fulfill({ json: { mode: 'ACCEPTANCE_REQUIRED' } }));
  await page.route('**/api/legal/documents/TERMS_OF_USE*', route => route.fulfill({ json: {
    version: { ...editions[index], locale: 'ru', type: 'TERMS_OF_USE', requiresAcceptance: true },
    content: '# Synthetic terms\n',
  } }));
  await page.route('**/api/auth/register', async route => {
    submissions++;
    const edition = editions[index]!;
    expect(route.request().postDataJSON().legalAcceptance).toEqual({
      id: edition.id, locale: 'ru', contentHash: edition.contentHash,
    });
    if (index === 0) {
      index = 1;
      await route.fulfill({ status: 409, json: { code: 'LEGAL_VERSION_CHANGED', error: 'Changed' } });
    } else {
      await route.fulfill({ status: 201, json: {
        accessToken: 'synthetic-browser-fixture', user: { id: 'synthetic', name: 'Synthetic', email: 'legal@example.invalid' },
      } });
    }
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/register');
  await page.locator('#email').fill('legal@example.invalid');
  await page.locator('#password').fill('synthetic-password');
  const confirm = page.getByRole('checkbox');
  const register = page.getByRole('button', { name: /создать аккаунт/i });
  await expect(confirm).not.toBeChecked();
  await expect(register).toBeDisabled();
  await expect(page.getByRole('link', { name: /Условия использования и Лицензионную политику/ }))
    .toHaveAttribute('href', '/terms/?version=1.0&locale=ru');
  expect(submissions).toBe(0);
  await confirm.check();
  await register.click();
  await expect(page.getByRole('alert')).toContainText('Условия использования обновились');
  await expect(page.locator('#email')).toHaveValue('legal@example.invalid');
  await expect(confirm).not.toBeChecked();
  await expect(register).toBeDisabled();
  await confirm.check();
  await register.click();
  await expect(page).toHaveURL(/\/app(?:\/|$)/);
  expect(submissions).toBe(2);
});
