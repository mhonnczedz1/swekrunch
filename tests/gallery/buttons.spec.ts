import { expect, test, type Locator, type Page } from '@playwright/test';

const SECTION = '[data-section="buttons"]';

/** Resolve a custom property to the rgb() string the browser computes for color. */
async function resolved(page: Page, token: string): Promise<string> {
  return page.evaluate((t) => {
    const probe = document.createElement('span');
    probe.style.color = `var(${t})`;
    document.body.appendChild(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  }, token);
}

/** Press Tab until the target has focus (focus-visible via keyboard). */
async function tabTo(page: Page, target: Locator) {
  await page.locator(SECTION).locator('h2').evaluate((el) => {
    const s = document.createElement('span');
    s.tabIndex = -1;
    s.dataset.tabStart = '1';
    el.prepend(s);
    s.focus();
  });
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((el) => el === document.activeElement)) return;
  }
  // WebKit skips buttons when Tabbing by default. Keyboard modality is set by the Tab presses above,
  // so a programmatic focus still matches :focus-visible.
  await target.focus();
  expect(await target.evaluate((el) => el === document.activeElement)).toBe(true);
}

test.describe('buttons, kicker, choices', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/gallery');
  });

  test('every variant at both sizes renders; phone buttons are at least 44px tall', async ({ page }, testInfo) => {
    const section = page.locator(`${SECTION} [data-grid]`);
    for (const variant of ['primary', 'secondary', 'quiet']) {
      for (const size of ['md', 'lg']) {
        const btns = section.locator(`[data-variant="${variant}"][data-size="${size}"]`);
        await expect(btns).toHaveCount(2); // enabled and disabled
        for (let i = 0; i < 2; i++) {
          await expect(btns.nth(i)).toBeVisible();
          if (testInfo.project.name.startsWith('phone')) {
            const box = await btns.nth(i).boundingBox();
            expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
          }
        }
      }
    }
  });

  test('a disabled primary does not count clicks', async ({ page }) => {
    const section = page.locator(`${SECTION} [data-grid]`);
    const counter = section;
    const enabled = section.locator('[data-variant="primary"][data-size="md"]:not([disabled])');
    const disabled = section.locator('[data-variant="primary"][data-size="md"][disabled]');
    await enabled.click();
    await expect(counter).toHaveAttribute('data-clicks', '1');
    await disabled.click({ force: true });
    await expect(counter).toHaveAttribute('data-clicks', '1');
  });

  test('keyboard focus shows the 3px --focus ring on a button', async ({ page }) => {
    const btn = page.locator(`${SECTION} [data-grid] [data-variant="secondary"][data-size="md"]:not([disabled])`);
    await tabTo(page, btn);
    const focus = await resolved(page, '--focus');
    const s = await btn.evaluate((el) => {
      const c = getComputedStyle(el);
      return { w: c.outlineWidth, color: c.outlineColor };
    });
    expect(s.w).toBe('3px');
    expect(s.color).toBe(focus);
  });

  test('a long label wraps inside a 200px container', async ({ page }) => {
    const btn = page.locator(`${SECTION} [data-narrow] button`);
    const m = await btn.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth, h: el.getBoundingClientRect().height }));
    expect(m.sw).toBeLessThanOrEqual(m.cw);
    expect(m.h).toBeGreaterThan(44);
  });

  test('clicking the idle choice toggles aria-pressed; the right choice says "Right answer"', async ({ page }) => {
    const section = page.locator(SECTION);
    const idle = section.locator('[data-choice="toggle"]');
    await expect(idle).toHaveAttribute('aria-pressed', 'false');
    await idle.click();
    await expect(idle).toHaveAttribute('aria-pressed', 'true');
    await idle.click();
    await expect(idle).toHaveAttribute('aria-pressed', 'false');
    await expect(section.getByRole('button', { name: /Right answer/ })).toHaveCount(1);
    await expect(section.locator('[data-choice="right"]')).toContainText('Right answer');
    await expect(section.locator('[data-choice="wrong"]')).toContainText('Your answer, not right');
  });

  test('selected choice uses --focus border and inner ring, never outline; focus ring still shows', async ({ page }) => {
    const sel = page.locator(`${SECTION} [data-choice="selected"]`);
    const focus = await resolved(page, '--focus');
    const s = await sel.evaluate((el) => {
      const c = getComputedStyle(el);
      return { border: c.borderTopColor, shadow: c.boxShadow, outline: c.outlineStyle };
    });
    expect(s.border).toBe(focus);
    expect(s.shadow).toContain(focus);
    expect(s.outline).toBe('none');
    await tabTo(page, sel);
    const f = await sel.evaluate((el) => {
      const c = getComputedStyle(el);
      return { w: c.outlineWidth, color: c.outlineColor };
    });
    expect(f.w).toBe('3px');
    expect(f.color).toBe(focus);
  });

  test('kickers use 0.08em tracking; accent uses --accent-text', async ({ page }) => {
    const section = page.locator(SECTION);
    for (const tone of ['accent', 'muted']) {
      const k = section.locator(`[data-kicker="${tone}"]`);
      const s = await k.evaluate((el) => {
        const c = getComputedStyle(el);
        return { ls: parseFloat(c.letterSpacing), fs: parseFloat(c.fontSize), color: c.color };
      });
      expect(Math.abs(s.ls - 0.08 * s.fs)).toBeLessThanOrEqual(0.1);
      if (tone === 'accent') expect(s.color).toBe(await resolved(page, '--accent-text'));
      else expect(s.color).toBe(await resolved(page, '--muted'));
    }
  });
});
