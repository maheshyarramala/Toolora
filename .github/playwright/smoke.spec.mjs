import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('homepage renders and primary navigation works', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('All Your Everyday Tools');
  await expect(page.getByRole('link', { name: /all tools/i }).first()).toBeVisible();
  await page.goto('/tools');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('All Tools Directory');
  await expect(page.getByText('111 total tools')).toBeVisible();
});

test('direct links to key tool routes load without a server-side 404', async ({ page }) => {
  for (const [route, heading] of [
    ['/tools/pdf-merger', 'PDF Merger'],
    ['/tools/document-studio', 'Document Studio'],
  ]) {
    await page.goto(route);
    await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
  }
});

test('homepage has no critical WCAG 2.1 accessibility violations', async ({ page }) => {
  await page.goto('/');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const critical = results.violations.filter((violation) => violation.impact === 'critical');
  expect(critical, critical.map((item) => `${item.id}: ${item.help}`).join('\n')).toEqual([]);
});
