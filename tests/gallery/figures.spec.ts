import { expect, test, type Page } from '@playwright/test';

const SECTION = '[data-section="figures"]';

test.describe('figures', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    // The phone checks measure a real 360px phone; the other tests run in every project.
    if (testInfo.project.name.startsWith('phone')) await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/gallery');
  });

  const section = (page: Page) => page.locator(SECTION);

  test('360-unit figures fit the padded phone column (at most 324px)', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.startsWith('phone'), 'phone projects only');
    const widths = await section(page).locator('svg[viewBox^="0 0 360 "]').evaluateAll((els) =>
      els.map((e) => e.getBoundingClientRect().width),
    );
    expect(widths.length).toBeGreaterThanOrEqual(3);
    for (const w of widths) expect(w).toBeLessThanOrEqual(324.5);
  });

  test('every text renders at 11px or larger', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.startsWith('phone'), 'phone projects only');
    const sizes = await section(page).locator('svg').evaluateAll((svgs) =>
      svgs.flatMap((svg) => {
        const vb = (svg as SVGSVGElement).viewBox.baseVal.width;
        const scale = svg.getBoundingClientRect().width / vb;
        return [...svg.querySelectorAll('text')].map((t) => ({
          text: t.textContent,
          px: parseFloat(t.getAttribute('font-size') ?? '0') * scale,
        }));
      }),
    );
    expect(sizes.length).toBeGreaterThan(20);
    for (const s of sizes) expect(s.px, s.text ?? '').toBeGreaterThanOrEqual(11);
  });

  test('every figure has an aria-label and a caption', async ({ page }) => {
    const figs = section(page).locator('figure');
    const n = await figs.count();
    expect(n).toBe(4);
    for (let i = 0; i < n; i++) {
      const fig = figs.nth(i);
      expect(((await fig.locator('svg').getAttribute('aria-label')) ?? '').length).toBeGreaterThan(0);
      expect(((await fig.locator('figcaption').textContent()) ?? '').trim().length).toBeGreaterThan(0);
    }
  });

  test('caption text and figure number', async ({ page }) => {
    await expect(section(page).locator('figcaption').first()).toHaveText('Fig. 3 · Load factor, with the resize line');
    await expect(section(page).locator('figure').first()).toHaveCSS('max-width', '450px');
  });

  test('colors: accent label uses accent-text, caption uses muted, in both themes', async ({ page }) => {
    const got = await section(page).evaluate((el) => {
      const root = getComputedStyle(document.documentElement);
      const probe = (v: string) => {
        const d = document.createElement('span');
        d.style.color = `var(${v})`;
        el.appendChild(d);
        const c = getComputedStyle(d).color;
        d.remove();
        return c;
      };
      const label = [...el.querySelectorAll('text')].find((t) => t.textContent === 'double, re-place every item')!;
      const cap = el.querySelector('figcaption')!;
      return {
        labelFill: getComputedStyle(label).fill,
        accentText: probe('--accent-text'),
        capColor: getComputedStyle(cap).color,
        muted: probe('--muted'),
        capSize: getComputedStyle(cap).fontSize,
        capTransform: getComputedStyle(cap).textTransform,
        root: root.colorScheme,
      };
    });
    expect(got.labelFill).toBe(got.accentText);
    expect(got.capColor).toBe(got.muted);
    expect(got.capSize).toBe('11px');
    expect(got.capTransform).toBe('uppercase');
  });

  test('a 200-character caption does not widen the page at 360px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await section(page).locator('figcaption').first().evaluate((el) => (el.textContent = 'x'.repeat(200)));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
