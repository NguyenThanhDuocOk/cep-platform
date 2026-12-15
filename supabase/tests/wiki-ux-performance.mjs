import { mkdirSync, writeFileSync } from 'node:fs';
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
const results = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const login = async () => {
    await page.goto(origin + '/vi/login/?next=%2Fvi%2Fadmin%2Fwiki%2F');
    await page.waitForFunction(() =>
      Object.keys(document.querySelector('.auth-form') ?? {}).some((key) => key.startsWith('__reactProps$'))
    );
    await page.locator('#auth-email').fill('editor@example.invalid');
    await page.locator('#auth-password').fill('Local QA password');
    await page.locator('.auth-form button').click();
    await page.waitForURL(origin + '/vi/admin/wiki/');
  };
  for (const path of [
    '/vi/',
    '/vi/schools/',
    '/vi/schools/qa-university-03/',
    '/vi/account/',
    '/vi/admin/wiki/',
    '/vi/admin/wiki/qa-university-01/',
  ]) {
    if (path === '/vi/account/') await login();
    const samples = [];
    for (let i = 0; i < 4; i++) {
      await page.goto(origin + path);
      await page.waitForFunction(() => performance.getEntriesByType('navigation')[0]?.loadEventEnd > 0);
      if (path.includes('/admin/wiki/qa-')) await page.locator('.wiki-editor').waitFor();
      if (path === '/vi/admin/wiki/') await page.locator('.admin-account-table').waitFor();
      if (path === '/vi/account/') await page.locator('#member-saved').filter({ visible: true }).waitFor();
      const sample = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const rect = (selector) => {
          const node = document.querySelector(selector);
          return node ? Math.round(node.getBoundingClientRect().top + scrollY) : null;
        };
        return {
          ttfb: Math.round(nav.responseStart - nav.requestStart),
          load: Math.round(nav.loadEventEnd - nav.startTime),
          height: document.documentElement.scrollHeight,
          firstCardY: rect('.school-card'),
          savedY: rect('#member-saved'),
          saveY: rect('.wiki-editor-toolbar button[type=submit]') ?? rect('.wiki-editor button[type=submit]'),
          visibleLanguages: [...document.querySelectorAll('fieldset[lang]')].filter(
            (node) => node.getBoundingClientRect().height > 0
          ).length,
          jsKiB: Math.round(
            performance
              .getEntriesByType('resource')
              .filter((r) => r.initiatorType === 'script')
              .reduce((sum, r) => sum + r.decodedBodySize, 0) / 1024
          ),
        };
      });
      samples.push(sample);
    }
    const median = (key) =>
      samples
        .slice(1)
        .map((row) => row[key])
        .sort((a, b) => a - b)[1];
    results.push({
      path,
      cold: samples[0],
      warm: { ttfb: median('ttfb'), load: median('load') },
      layout: samples[3],
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/vi/schools/');
  results.push({
    path: '/vi/schools/ @390',
    layout: await page.evaluate(() => ({
      height: document.documentElement.scrollHeight,
      firstCardY: Math.round(document.querySelector('.school-card').getBoundingClientRect().top + scrollY),
    })),
  });
  mkdirSync('docs/wiki-ux', { recursive: true });
  writeFileSync('docs/wiki-ux/' + phase + '-performance.json', JSON.stringify(results, null, 2));
  console.log(
    JSON.stringify(
      results.map((row) => ({ path: row.path, warm: row.warm, layout: row.layout })),
      null,
      2
    )
  );
} finally {
  await browser.close();
}
