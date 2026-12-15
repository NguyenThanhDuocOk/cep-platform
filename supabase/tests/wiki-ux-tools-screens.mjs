import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(
  pathToFileURL(resolve(process.env.CEP_PLAYWRIGHT_PATH ?? '.qa/playwright/package/index.mjs'))
);
const phase = process.argv.includes('--after') ? 'after' : 'before',
  origin = 'http://127.0.0.1:46054';
const text = JSON.parse(readFileSync('messages/vi.json', 'utf8'));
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
  await page.locator('#auth-email').fill('editor@example.invalid');
  await page.locator('#auth-password').fill('Local QA password');
  await page.locator('.auth-form button').click();
  await page.waitForURL(origin + '/vi/admin/wiki/');
  const panel = page
    .locator('details')
    .filter({ has: page.locator('summary').filter({ hasText: text.wikiV1.bulkImport }) })
    .filter({ visible: true })
    .first();
  await panel.locator('summary').first().click();
  await panel
    .locator('input[type=file]')
    .setInputFiles({
      name: 'qa-ux.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'university_slug,city_code,institution_type,name_vi\r\nqa-import-preview,qa-city,public,Đại học QA nhập thử\r\n'
      ),
    });
  await panel.getByRole('button', { name: text.wikiV1.previewImport, exact: true }).click();
  const preview = panel.locator('tbody tr').first().locator('details').first();
  await preview.locator('summary').first().click();
  if (phase === 'after')
    await preview.locator('.wiki-import-summary > details').first().locator('summary').click();
  await preview.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/wiki-ux/' + phase + '-import.png' });
  await page.goto(origin + '/vi/admin/wiki/qa-university-01/');
  if (phase === 'after')
    await page
      .locator('.wiki-section-nav button')
      .filter({ hasText: text.wikiCms.section.university_media })
      .filter({ visible: true })
      .first()
      .click();
  else await page.locator('.wiki-jump a[href="#wiki-university_media"]').click();
  const media = page.locator('#wiki-university_media');
  await media.getByRole('button', { name: text.wikiCms.add, exact: true }).click();
  await media.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/wiki-ux/' + phase + '-media.png' });
  console.log(
    'PASS ' + phase + ' import preview and media form screenshots; no draft saved or import applied'
  );
} finally {
  await browser.close();
}
