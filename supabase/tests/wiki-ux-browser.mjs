import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(
  pathToFileURL(resolve(process.env.CEP_PLAYWRIGHT_PATH ?? '.qa/playwright/package/index.mjs'))
);
const phase = process.argv.includes('--after') ? 'after' : 'before';
const output = resolve('docs/wiki-ux');
mkdirSync(output, { recursive: true });
const origin = 'http://127.0.0.1:46054';
const messages = JSON.parse(readFileSync('messages/vi.json', 'utf8'));
const browser = await chromium.launch({
  executablePath: process.env.CEP_CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const metrics = { phase, journeys: [], screens: [] };
const errors = [];
const page = async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await context.newPage();
  p.setDefaultTimeout(60000);
  p.on('pageerror', (e) => errors.push(e.message));
  return p;
};
const go = (p, path) => p.goto(origin + path, { timeout: 120000 });
const capture = async (p, name) => {
  if (['management', 'queue'].includes(name)) await p.locator('.admin-account-table').waitFor();
  if (['editor', 'editor-form', 'review'].includes(name))
    await p.locator(phase === 'after' ? '.wiki-editor-toolbar' : '.wiki-editor').waitFor();
  if (['portal', 'saved'].includes(name))
    await p.locator('#member-saved').filter({ visible: true }).waitFor();
  await p.screenshot({ path: resolve(output, phase + '-' + name + '.png') });
  const data = await p.evaluate(() => ({
    height: document.documentElement.scrollHeight,
    viewport: innerHeight,
    inputsWithLayoutBoxes: [...document.querySelectorAll('input:not([type=hidden]),textarea,select')].filter(
      (e) => e.getBoundingClientRect().height > 0
    ).length,
    overflow: document.documentElement.scrollWidth > innerWidth,
  }));
  metrics.screens.push({ name, ...data });
  console.log(name + ': ' + JSON.stringify(data));
};
const login = async (p, role, next) => {
  await go(p, '/vi/login/?next=' + encodeURIComponent(next));
  await p.waitForFunction(() =>
    Object.keys(document.querySelector('.auth-form') ?? {}).some((key) => key.startsWith('__reactProps$'))
  );
  await p.locator('#auth-email').fill(role + '@example.invalid');
  await p.locator('#auth-password').fill('Local QA password');
  await p.locator('.auth-form button').click();
  await p.waitForURL(origin + next, { waitUntil: 'commit', timeout: 120000 });
};
try {
  const guest = await page();
  await go(guest, '/vi/');
  await capture(guest, 'home');
  await go(guest, '/vi/schools/');
  await capture(guest, 'listing');
  console.log('PUBLIC JOURNEY: ' + (await guest.locator('main').innerText()).slice(0, 1800));
  await guest.locator('form input[name=q]').fill('QA 03');
  await guest.locator('form.listing-filter button[type=submit]').filter({ visible: true }).first().click();
  await guest.waitForURL((url) => url.searchParams.get('q') === 'QA 03');
  await guest.getByRole('link', { name: 'Đại học QA 03', exact: true }).last().click();
  await guest.waitForURL(/qa-university-03/);
  await capture(guest, 'detail');
  await guest.setViewportSize({ width: 390, height: 844 });
  await go(guest, '/vi/schools/');
  await capture(guest, 'mobile');
  const student = await page();
  await login(student, 'student', '/vi/account/');
  await capture(student, 'portal');
  await student.locator('#member-saved').filter({ visible: true }).scrollIntoViewIfNeeded();
  await capture(student, 'saved');
  await go(student, '/vi/schools/qa-university-03/');
  const save = student.locator('.identity-actions').getByRole('button', { name: messages.save, exact: true });
  if (await save.count()) await save.click();
  await student.getByRole('button', { name: messages.unsave, exact: true }).first().waitFor();
  await go(student, '/vi/schools/');
  await student.locator('.school-card .compare-toggle').nth(0).click();
  await student.locator('.school-card .compare-toggle').nth(1).click();
  await student.locator('.compare-bar button.button-primary').click();
  await student.getByRole('dialog').waitFor();
  await capture(student, 'compare');
  const editor = await page();
  await login(editor, 'editor', '/vi/admin/wiki/');
  await capture(editor, 'management');
  await editor.getByRole('link', { name: 'Đại học QA 01', exact: true }).click();
  await editor.waitForURL(/qa-university-01/);
  await capture(editor, 'editor');
  await editor.locator('#wiki-overview').scrollIntoViewIfNeeded();
  await capture(editor, 'editor-form');
  console.log('EDITOR JOURNEY: ' + (await editor.locator('main').innerText()).slice(0, 2500));
  const publisher = await page();
  await login(publisher, 'publisher', '/vi/admin/wiki/');
  await go(publisher, '/vi/admin/wiki/?status=pending_review');
  await capture(publisher, 'queue');
  await publisher.getByRole('link', { name: 'Đại học QA 02', exact: true }).click();
  await publisher.waitForURL(/qa-university-02/);
  await capture(publisher, 'review');
  console.log('PUBLISHER JOURNEY: ' + (await publisher.locator('main').innerText()).slice(0, 1600));
  if (phase === 'after') {
    const ux = messages.wikiUx;
    const stale = await editor.context().newPage();
    stale.setDefaultTimeout(30000);
    await go(stale, '/vi/admin/wiki/qa-university-01/');
    await stale.locator('.wiki-editor-toolbar').waitFor();
    await stale.locator('#wiki-language-en').click();
    await editor.locator('#wiki-language-en').click();
    const overview = editor.locator('fieldset[lang=en]').getByLabel(messages.wikiCms.field.overview);
    let started, release;
    const startedSave = new Promise((resolve) => (started = resolve)),
      releaseSave = new Promise((resolve) => (release = resolve));
    let held = false;
    await editor.route('**/vi/admin/wiki/qa-university-01/**', async (route) => {
      if (!held && route.request().method() === 'POST' && route.request().headers()['next-action']) {
        held = true;
        const response = await route.fetch();
        started();
        await releaseSave;
        await route.fulfill({ response });
      } else await route.continue();
    });
    await editor.getByRole('checkbox', { name: ux.autosave, exact: true }).check();
    await overview.fill('UX autosave request snapshot.');
    await Promise.race([
      startedSave,
      new Promise((_, reject) => setTimeout(() => reject(Error('Autosave did not start')), 25000)),
    ]);
    await overview.fill('UX input typed while the previous save was in flight.');
    release();
    await editor.locator('.wiki-save-state').getByText(ux.unsaved, { exact: true }).waitFor();
    if ((await overview.inputValue()) !== 'UX input typed while the previous save was in flight.')
      throw Error('In-flight input lost');
    await editor
      .locator('.wiki-save-state')
      .getByText(/^Đã lưu lúc/)
      .waitFor({ timeout: 25000 });
    await stale.getByRole('checkbox', { name: ux.autosave, exact: true }).check();
    const staleOverview = stale.locator('fieldset[lang=en]').getByLabel(messages.wikiCms.field.overview);
    await staleOverview.fill('Uncommitted stale tab input.');
    await stale.getByRole('button', { name: messages.wikiCms.saveDraft, exact: true }).click();
    await stale.getByText(ux.conflict, { exact: true }).waitFor();
    if (await stale.getByRole('checkbox', { name: ux.autosave, exact: true }).isChecked())
      throw Error('Autosave not stopped on conflict');
    if ((await staleOverview.inputValue()) !== 'Uncommitted stale tab input.')
      throw Error('Conflict input lost');
    await capture(stale, 'conflict');
    await go(guest, '/en/schools/qa-university-01/');
    if ((await guest.locator('.detail-tabpanel:not([hidden])').innerText()).includes('UX input typed'))
      throw Error('Draft leaked publicly');
    metrics.autosave = {
      inflightEditsPreserved: true,
      conflictStopsAutosave: true,
      staleInputPreserved: true,
      publishedContentUnchanged: true,
    };
  }
  metrics.errors = errors;
  writeFileSync(resolve(output, phase + '-metrics.json'), JSON.stringify(metrics, null, 2));
  if (errors.length) throw Error(errors.join('\n'));
  console.log('PASS ' + phase + ' actual Chrome guest/student/editor/publisher journeys and screenshots');
} finally {
  await browser.close();
}
