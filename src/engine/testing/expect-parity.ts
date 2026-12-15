import { expect } from 'vitest';
import { render } from '../core/render.ts';
import type { Theme, ThemeName } from '../core/types.ts';
import type { Fixture } from './fixtures.ts';
import { normalizeSvg } from './normalize.ts';
import { adaptReferenceTheme } from './parity.ts';
import { loadReference } from './reference.ts';

/** Tests only: renders the fixture with `port` and with the reference, and asserts the same viewBox and markup. */
export function expectParity(fixture: Fixture, name: ThemeName, port: Theme): void {
  const ref = loadReference();
  const refTheme = name === 'dark' ? ref.DARK : ref.LIGHT;
  const { scene, layers, reference } = fixture.build({ port, ref: adaptReferenceTheme(refTheme, name) });
  const result = render(scene, port, layers);
  const expected = ref.renderStrings(reference.items, refTheme, reference.u, reference.o);
  expect(result.viewBoxAttr).toBe(expected.viewBox);
  expect(normalizeSvg(result.markup)).toBe(normalizeSvg(expected.markup));
}
