import { test, expect, type Page } from '@playwright/test';

async function freshApp(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dnes' })).toBeVisible({ timeout: 30_000 });
}

test.describe('English Cards', () => {
  test('loads, seeds vocabulary and shows the placement prompt', async ({ page }) => {
    await freshApp(page);
    await expect(page.getByTestId('placement-cta')).toBeVisible();
    await page.getByRole('link', { name: 'Slovíčka' }).click();
    await expect(page.getByText(/kartičiek z 39\d\d/)).toBeVisible();
    await page.getByTestId('vocab-search').fill('bollard');
    await expect(page.getByTestId('vocab-list').getByText('bollard', { exact: true })).toBeVisible();
  });

  test('daily session: reveal, grade, progress and persistence after reload', async ({ page }) => {
    await freshApp(page);
    await page.getByRole('button', { name: 'Preskočiť' }).click();
    await page.getByTestId('start-session').click();
    await expect(page.getByTestId('flashcard')).toBeVisible();
    await expect(page.getByTestId('progress-label')).toHaveText(/1 \/ 20/);
    const prompt = await page.getByTestId('prompt').textContent();
    expect(prompt?.trim().length).toBeGreaterThan(0);
    await page.getByTestId('reveal').click();
    await expect(page.getByTestId('answer')).toBeVisible();
    await expect(page.getByTestId('grade-3')).toContainText('Dobre');
    await page.getByTestId('grade-3').click();
    await expect(page.getByTestId('progress-label')).toHaveText(/2 \//);
    await page.getByTestId('reveal').click();
    await page.getByTestId('grade-1').click(); // "Neviem" is re-queued inside the session
    await expect(page.getByTestId('progress-label')).toHaveText(/3 \/ 2[1-9]/);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Dnes' })).toBeVisible();
    await expect(page.getByText('dnes zopakované').locator('..').getByText('2')).toBeVisible();
    await page.getByRole('link', { name: 'Štatistiky' }).click();
    await expect(page.getByText('rozpracovaných').locator('..').getByText(/^[1-9]/)).toBeVisible();
  });

  test('placement test records answers and can be resumed', async ({ page }) => {
    await freshApp(page);
    await page.getByRole('button', { name: 'Spustiť test' }).click();
    for (const answer of ['know', 'unsure', 'dont'] as const) {
      await expect(page.getByTestId('placement-card')).toBeVisible();
      await page.getByTestId('placement-reveal').click();
      if (answer === 'know') await page.getByRole('button', { name: 'Áno' }).click();
      await page.getByTestId(`placement-${answer}`).click();
    }
    await expect(page.getByText(/Zodpovedané 3/)).toBeVisible();
    await page.goto('/');
    await expect(page.getByTestId('placement-cta')).toContainText('Zodpovedané: 3');
    await expect(page.getByTestId('placement-cta')).toContainText('poznám 1');
  });

  test('import from pasted text with preview and duplicate detection', async ({ page }) => {
    await freshApp(page);
    await page.goto('/import');
    await page.getByTestId('import-text').fill('en;sk;exEn;exSk;pos;level\nwindlass;kotevné vratidlo;The windlass lifts the anchor.;Vratidlo zdvíha kotvu.;noun;B2\nbollard;kotviaci stĺpik;;;noun;B1');
    await page.getByTestId('import-analyse').click();
    await expect(page.getByTestId('import-preview')).toContainText('2 platných');
    await expect(page.getByTestId('import-preview')).toContainText('1 duplicít');
    await page.getByTestId('import-commit').click();
    await expect(page).toHaveURL(/\/vocab$/);
    await page.getByTestId('vocab-search').fill('windlass');
    await expect(page.getByTestId('vocab-list').getByText('windlass')).toBeVisible();
    await page.getByTestId('vocab-list').getByText('windlass').click();
    await expect(page.getByTestId('f-sk')).toHaveValue('kotevné vratidlo');
    await page.getByTestId('f-sk').fill('kotevné vratidlo (upravené)');
    await page.getByTestId('save-card').click();
    await page.getByTestId('vocab-search').fill('windlass');
    await expect(page.getByTestId('vocab-list')).toContainText('(upravené)');
  });

  test('settings: typing mode and dark theme apply', async ({ page }) => {
    await freshApp(page);
    await page.getByRole('button', { name: 'Preskočiť' }).click();
    await page.getByRole('link', { name: 'Nastavenia' }).click();
    await page.getByRole('radio', { name: 'Písanie' }).click();
    await page.getByRole('radio', { name: 'Tmavý' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.waitForTimeout(500); // let IndexedDB commit before reloading
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.goto('/');
    await page.getByTestId('start-session').click();
    await page.getByTestId('typing-input').fill('xyz');
    await page.getByTestId('typing-input').press('Enter');
    await expect(page.getByTestId('typed-result')).toContainText('Nesprávne');
  });

  test('multiple-choice answer highlights the result and suggests a grade', async ({ page }) => {
    await freshApp(page);
    await page.getByRole('button', { name: 'Preskočiť' }).click();
    await page.getByRole('link', { name: 'Nastavenia' }).click();
    await page.getByRole('radio', { name: 'Výber zo 4' }).click();
    await page.waitForTimeout(300);
    await page.goto('/');
    await page.getByTestId('start-session').click();
    await expect(page.getByTestId('choice')).toHaveCount(4);
    const answer = await page.getByTestId('choices').locator('button').first().textContent();
    await page.getByTestId('choice').first().click();
    await expect(page.getByTestId('typed-result')).toContainText(answer!.trim());
    await expect(page.getByTestId('grade-3')).toBeVisible();
    await page.getByTestId('grade-3').click();
    await expect(page.getByTestId('progress-label')).toHaveText(/2 \//);
    // placement test uses the same mode
    await page.goto('/placement');
    await expect(page.getByTestId('choice')).toHaveCount(4);
    await page.getByTestId('choice').first().click();
    await expect(page.getByTestId('typed-result')).toBeVisible();
    await expect(page.getByTestId('placement-know')).toBeVisible();
  });

  test('pairs game: match all pairs of a round, wrong pair is rejected', async ({ page }) => {
    await freshApp(page);
    await page.goto('/pairs?variant=read&count=5');
    await expect(page.getByTestId('pair-left')).toHaveCount(5);
    const lefts = page.getByTestId('pair-left');
    // deliberately wrong pair first
    const firstId = await lefts.first().getAttribute('data-card');
    await lefts.first().click();
    const otherRight = page.getByTestId('pair-right').filter({ hasNot: page.locator(`[data-card="${firstId}"]`) }).and(page.locator(`[data-card]:not([data-card="${firstId}"])`)).first();
    await otherRight.click();
    await expect(page.locator('.pair.wrong')).toHaveCount(2);
    await page.waitForTimeout(800);
    for (let i = 0; i < 5; i++) {
      const id = await lefts.nth(i).getAttribute('data-card');
      await lefts.nth(i).click();
      await page.locator(`[data-testid="pair-right"][data-card="${id}"]`).click();
    }
    await expect(page.getByTestId('pairs-done')).toBeVisible();
    await expect(page.getByTestId('pairs-done')).toContainText('5');
  });

  test('backup export contains cards and history', async ({ page }) => {
    await freshApp(page);
    await page.goto('/settings/backup');
    const dl = page.waitForEvent('download');
    await page.getByTestId('export-backup').click();
    const file = await dl;
    const stream = await file.createReadStream();
    const chunks: Buffer[] = [];
    for await (const c of stream) chunks.push(c as Buffer);
    const json = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    expect(json.app).toBe('english-cards');
    expect(json.cards.length).toBeGreaterThan(3000);
  });

  test('works offline after first load (service worker)', async ({ page, context }) => {
    await freshApp(page);
    await page.waitForFunction(async () => { const r = await navigator.serviceWorker?.getRegistration(); return !!r?.active; }, undefined, { timeout: 30_000 });
    await page.waitForTimeout(1500);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Dnes' })).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Preskočiť' }).click();
    await page.getByTestId('start-session').click();
    await expect(page.getByTestId('flashcard')).toBeVisible();
    await context.setOffline(false);
  });
});
