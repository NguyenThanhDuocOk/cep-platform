import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(
  pathToFileURL(resolve(process.env.CEP_PLAYWRIGHT_PATH ?? '.qa/playwright/package/index.mjs'))
);
const browser = await chromium.launch({
  executablePath: process.env.CEP_CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const origin = 'http://127.0.0.1:46054',
  errors = [],
  checks = [];
const go = (page, path) => page.goto(origin + path);
const make = async (role) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } }),
    page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (/MISSING_MESSAGE|INVALID_MESSAGE|FORMATTING_ERROR/.test(message.text())) errors.push(message.text());
  });
  if (role) {
    await go(page, '/vi/login/?next=%2Fvi%2Faccount%2F');
    await page.waitForFunction(() =>
      Object.keys(document.querySelector('.auth-form') ?? {}).some((key) => key.startsWith('__reactProps$'))
    );
    await page.locator('#auth-email').fill(role + '@example.invalid');
    await page.locator('#auth-password').fill('Local QA password');
    await page.locator('.auth-form button').click();
    await page.waitForURL(origin + '/vi/account/');
  } else await go(page, '/vi/');
  return page;
};
try {
  const guest = await make(),
    student = await make('student'),
    editor = await make('editor'),
    publisher = await make('publisher');
  for (const language of ['vi', 'en', 'zh-cn'])
    for (const theme of ['light', 'dark', 'system'])
      for (const width of [320, 768, 1440]) {
        const strings = JSON.parse(readFileSync('messages/' + language + '.json', 'utf8'));
        for (const page of [guest, student, editor, publisher]) {
          await page.setViewportSize({ width, height: 1000 });
          await page.emulateMedia({ colorScheme: 'dark' });
          await page.evaluate((value) => localStorage.setItem('cep:theme', value), theme);
        }
        for (const [page, path, ready] of [
          [guest, `/${language}/`, 'main h1'],
          [guest, `/${language}/schools/`, '.school-card'],
          [guest, `/${language}/schools/qa-university-03/`, '.school-research-facts'],
          [student, `/${language}/account/`, '#member-saved'],
          [editor, `/${language}/admin/wiki/`, '.admin-account-table'],
          [editor, `/${language}/admin/wiki/qa-university-01/`, '.wiki-editor-toolbar'],
          [publisher, `/${language}/admin/wiki/qa-university-02/`, '.wiki-comparison'],
        ]) {
          await go(page, path);
          await page.locator(ready).filter({ visible: true }).first().waitFor();
          await page.waitForFunction(
            (value) => document.documentElement.dataset.theme === value,
            theme === 'light' ? 'light' : 'dark'
          );
          assert.equal(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            true,
            path + ' overflow ' + width + ' ' + theme
          );
          checks.push({ language, theme, width, path });
          if (page === editor && path.includes('qa-university')) {
            for (const key of ['content_sources', 'programs', 'university_media']) {
              await page
                .locator('.wiki-section-nav button')
                .filter({ hasText: strings.wikiCms.section[key] })
                .filter({ visible: true })
                .first()
                .click();
              await page.locator('#wiki-' + key).filter({ visible: true }).first().waitFor();
              assert.equal(
                await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
                true,
                key + ' overflow'
              );
            }
          }
        }
        if (language === 'vi' && theme === 'dark' && width === 320)
          await editor.screenshot({ path: 'docs/wiki-ux/after-editor-mobile-dark.png' });
      }
  await editor.setViewportSize({ width: 1440, height: 1000 });
  await go(editor, '/vi/admin/wiki/qa-university-01/');
  await editor.waitForFunction(() =>
    Object.keys([...document.querySelectorAll('#wiki-language-vi')].find((el) => el.getClientRects().length) ?? {}).some((key) =>
      key.startsWith('__reactProps$')
    )
  );
  await editor.locator('#wiki-language-vi').filter({ visible: true }).first().focus();
  await editor.keyboard.press('ArrowRight');
  await editor.waitForFunction(
    () => [...document.querySelectorAll('#wiki-language-en')].some(
      (el) => el.getClientRects().length && el.getAttribute('aria-selected') === 'true'
    )
  );
  assert.equal(await editor.locator('#wiki-language-en').filter({ visible: true }).first().getAttribute('aria-selected'), 'true');
  assert.equal(await editor.locator('fieldset[lang]').filter({ visible: true }).count(), 1);
  const preview = editor.getByRole('button', { name: 'Xem trước nội dung', exact: true });
  await preview.click();
  await editor.getByRole('dialog').waitFor();
  await editor.screenshot({ path: 'docs/wiki-ux/after-preview.png' });
  await editor.keyboard.press('Escape');
  await editor.getByRole('dialog').waitFor({ state: 'hidden' });
  await go(guest, '/vi/schools/qa-university-03/');
  await guest.locator('.school-research-facts a[href="#wiki-cost"]').click();
  await guest.locator('#wiki-cost').filter({ visible: true }).first().waitFor();
  assert.equal(
    await guest.getByRole('tab', { name: 'Học phí', exact: true }).getAttribute('aria-selected'),
    'true'
  );
  await guest.getByRole('tab', { name: 'Học phí', exact: true }).press('Home');
  assert.equal(
    await guest.getByRole('tab', { name: 'Tổng quan', exact: true }).getAttribute('aria-selected'),
    'true'
  );
  await guest.setViewportSize({ width: 320, height: 844 });
  await go(guest, '/vi/schools/');
  await guest.locator('.wiki-filter-toggle').filter({ visible: true }).first().click();
  await guest.locator('.wiki-filter-body').filter({ visible: true }).first().waitFor();
  await guest.screenshot({ path: 'docs/wiki-ux/after-mobile-filters.png' });
  await guest.locator('.advanced-filter summary').filter({ visible: true }).first().click();
  await guest.locator('form input[name=q]').filter({ visible: true }).first().fill('QA 02');
  await guest.locator('form select[name=scholarshipType]').filter({ visible: true }).first().selectOption('university');
  await guest.locator('.wiki-filter-apply').filter({ visible: true }).first().click();
  await guest.waitForURL((url) => url.searchParams.get('scholarshipType') === 'university');
  await guest.getByRole('heading', { name: 'Đại học QA 02', exact: true }).waitFor();
  await guest.screenshot({ path: 'docs/wiki-ux/after-mobile-filter-applied.png' });
  assert.deepEqual(errors, []);
  writeFileSync(
    'docs/wiki-ux/matrix-results.json',
    JSON.stringify(
      { routeChecks: checks.length, checks, keyboard: true, preview: true, mobileFilters: true, errors },
      null,
      2
    )
  );
  console.log(
    'PASS ' +
      checks.length +
      ' production route checks: VI/EN/ZH-CN × Light/Dark/System × 320/768/1440; section forms, keyboard tabs, preview and mobile filters'
  );
} finally {
  await browser.close();
}
