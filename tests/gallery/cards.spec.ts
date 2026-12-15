import { expect, test, type Page } from '@playwright/test';

const SECTION = '[data-section="cards"]';

test.describe('cards', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/gallery');
  });

  const section = (page: Page) => page.locator(SECTION);

  test('resume bar at 320px: named by ariaLabel, title ellipsized, no overflow', async ({ page }) => {
    const s = section(page);
    const bar = s.getByRole('link', { name: 'Resume: Designing a rate limiter, step 3' });
    await expect(bar).toBeVisible();
    const got = await bar.evaluate((el) => {
      const title = el.querySelector('[data-resume-title]') as HTMLElement;
      const cs = getComputedStyle(title);
      return {
        titleScroll: title.scrollWidth,
        titleClient: title.clientWidth,
        barScroll: el.scrollWidth,
        barClient: el.clientWidth,
        width: el.getBoundingClientRect().width,
        size: cs.fontSize,
        weight: cs.fontWeight,
        overflow: cs.textOverflow,
      };
    });
    expect(got.titleScroll).toBeGreaterThan(got.titleClient);
    expect(got.barScroll).toBeLessThanOrEqual(got.barClient);
    expect(got.width).toBeLessThanOrEqual(320.5);
    expect(got.size).toBe('15px');
    expect(got.weight).toBe('800');
    expect(got.overflow).toBe('ellipsis');
  });

  test('tab bar: one current item, count in name, 5 cells, tall targets, height', async ({ page }, info) => {
    const nav = section(page).getByRole('navigation', { name: 'Tabs demo' });
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(nav.getByRole('link', { name: 'Path' })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link', { name: /Review/ })).toContainText('7');
    const list = nav.locator('ul').first();
    await expect(list.locator(':scope > li')).toHaveCount(5);
    const heights = await nav.locator('a:visible, summary').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThanOrEqual(5);
    for (const h of heights) expect(h).toBeGreaterThanOrEqual(44);
    const h = (await list.boundingBox())!.height;
    const dark = info.project.name.includes('dark');
    expect(Math.abs(h - (dark ? 67 : 67.5))).toBeLessThanOrEqual(0.5);
  });

  test('tab labels are 11px mono uppercase and the current one uses accent-text at 600', async ({ page }) => {
    const nav = section(page).getByRole('navigation', { name: 'Tabs demo' });
    const got = await nav.getByRole('link', { name: 'Path' }).evaluate((el) => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--accent-text)';
      document.body.appendChild(probe);
      const accent = getComputedStyle(probe).color;
      probe.remove();
      const cs = getComputedStyle(el);
      return { size: cs.fontSize, tt: cs.textTransform, weight: cs.fontWeight, color: cs.color, accent };
    });
    expect(got.size).toBe('11px');
    expect(got.tt).toBe('uppercase');
    expect(got.weight).toBe('600');
    expect(got.color).toBe(got.accent);
  });

  test('card tones: hot has accent border, analogy a 5px accent left border', async ({ page }) => {
    const s = section(page);
    const probe = (el: Element, prop: string) => {
      const p = document.createElement('span');
      p.style.color = 'var(--accent)';
      document.body.appendChild(p);
      const accent = getComputedStyle(p).color;
      p.remove();
      return { got: getComputedStyle(el).getPropertyValue(prop), accent, left: getComputedStyle(el).borderLeftWidth };
    };
    const hot = await s.locator('[data-card="hot"]').evaluate(probe, 'border-top-color');
    expect(hot.got).toBe(hot.accent);
    const an = await s.locator('[data-card="analogy"]').evaluate(probe, 'border-left-color');
    expect(an.got).toBe(an.accent);
    expect(an.left).toBe('5px');
    await expect(s.locator('[data-card="default"]')).toBeVisible();
  });

  test('tab bar count badge is at least 11px', async ({ page }) => {
    const nav = section(page).getByRole('navigation', { name: 'Tabs demo' });
    const size = await nav.evaluate((el) => {
      const badge = [...el.querySelectorAll('span')].find((s) => s.children.length === 0 && s.textContent === '7');
      return badge ? parseFloat(getComputedStyle(badge).fontSize) : 0;
    });
    expect(size).toBeGreaterThanOrEqual(11);
  });
});
