import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(
  pathToFileURL(resolve(process.env.CEP_PLAYWRIGHT_PATH ?? '.qa/playwright/package/index.mjs'))
);
const phase = process.argv.includes('--after') ? 'after' : 'before',
  origin = 'http://127.0.0.1:46054';
const browser = await chromium.launch({
  executablePath: process.env.CEP_CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(30000);
  await page.goto(origin + '/vi/login/?next=%2Fvi%2Fadmin%2Fwiki%2F');
  await page.waitForFunction(() =>
    Object.keys(document.querySelector('.auth-form') ?? {}).some((key) => key.startsWith('__reactProps$'))
  );
  await page.locator('#auth-email').fill('publisher@example.invalid');
  await page.locator('#auth-password').fill('Local QA password');
  await page.locator('.auth-form button').click();
  await page.waitForURL(origin + '/vi/admin/wiki/');
  const filter = page.locator('form select[name=status]');
  await filter.waitFor();
  const defaultStatus = await filter.inputValue();
  let queueSteps = 0;
  if (defaultStatus !== 'pending_review') {
    await filter.selectOption('pending_review');
    queueSteps++;
    await page.locator('form.admin-account-filters button').click();
    queueSteps++;
    await page.waitForURL((url) => url.searchParams.get('status') === 'pending_review');
  }
  await page.getByRole('link', { name: 'Đại học QA 02', exact: true }).click();
  queueSteps++;
  await page.waitForURL(/qa-university-02/);
  let comparisonSteps = 0;
  if (phase === 'before') {
    const current = page.locator('fieldset[lang=vi]').getByLabel('Giới thiệu');
    await current.waitFor();
    const latest = await current.inputValue();
    await page.getByRole('link', { name: /Phiên bản 1 · Đã xuất bản/ }).click();
    comparisonSteps++;
    await page.waitForURL((url) => url.searchParams.has('revision'));
    const previous = await page.locator('fieldset[lang=vi]').getByLabel('Giới thiệu').inputValue();
    assert.notEqual(previous, latest);
    await page.goBack();
    comparisonSteps++;
  } else {
    await page.locator('.wiki-comparison-columns').waitFor();
    const columns = page.locator('.wiki-comparison-columns > div');
    assert.notEqual(await columns.nth(0).innerText(), await columns.nth(1).innerText());
    assert.equal(await page.locator('.wiki-workflow button[value=approve]').isVisible(), true);
  }
  const result = {
    phase,
    publisherDefaultStatus: defaultStatus,
    openReviewSteps: queueSteps,
    comparePreviousVersionExtraNavigationSteps: comparisonSteps,
  };
  writeFileSync('docs/wiki-ux/' + phase + '-navigation.json', JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
}
