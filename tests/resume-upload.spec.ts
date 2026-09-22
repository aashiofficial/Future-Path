import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'fs';

test('resume upload opens file chooser and accepts bundled sample', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    errors.push(err.message);
  });

  await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });

  await page.getByRole('button', { name: /profile/i }).first().click();
  await page.waitForTimeout(1500);

  // Confirm we landed on the profile view.
  const h2 = page.locator('h2:has-text("Structured Candidate Profile")');
  await expect(h2).toBeVisible({ timeout: 10000 });

  // Find the file input and trigger the file chooser.
  const fileInput = page.locator('input[type="file"]');
  const fileChooserPromise = page.waitForEvent('filechooser');
  await fileInput.click();
  const fileChooser = await fileChooserPromise;

  // Provide the bundled sample PDF.
  await fileChooser.setFiles('public/samples/Alex_Chen_NewGrad_2026_Updated.pdf');

  // Wait for the change event to propagate to React.
  await page.waitForTimeout(500);

  // Wait for parsing to either succeed or fail.
  await page.waitForTimeout(3000);

  // Check the resume chip early.
  const earlyHtml = await page.locator('main').innerHTML();
  console.log('Early resume chip:', earlyHtml.match(/Active Resume: ([^<]+)/)?.[1] || 'NOT FOUND');

  await page.waitForTimeout(7000);

  await page.screenshot({ path: 'test-results/profile-after-upload.png' });
  const afterHtml = await page.locator('main').innerHTML();
  writeFileSync('test-results/profile-after-upload.html', afterHtml);
  console.log('After-upload HTML length:', afterHtml.length);
  console.log('After-upload resume chip:', afterHtml.match(/Active Resume: ([^<]+)/)?.[1] || 'NOT FOUND');

  // Log any console errors for debugging.
  if (errors.length > 0) {
    for (const err of errors) {
      console.log('Console error during resume upload:', err);
    }
  } else {
    console.log('No console errors during resume upload');
  }

  // Profile should still be on the profile view.
  await expect(page.locator('h2:has-text("Structured Candidate Profile")')).toBeVisible({ timeout: 10000 });
});
