import { expectTypeOf, test } from 'vitest';
import type { query, useView } from '..';
import type { SummaryView } from './basics';
import type { MocksView } from './mocks';
import type { ViewName, ViewResult } from './index';

test('view types', () => {
  expectTypeOf<ViewResult<'summary'>>().toEqualTypeOf<SummaryView>();
  expectTypeOf<ReturnType<typeof query<'summary'>>>().toEqualTypeOf<Promise<SummaryView>>();
  expectTypeOf<ReturnType<typeof useView<'summary'>>>().toEqualTypeOf<SummaryView | undefined>();
  expectTypeOf<ViewResult<'mocks'>>().toEqualTypeOf<MocksView>();
  expectTypeOf<'summary'>().toExtend<ViewName>();
  expectTypeOf<'nope'>().not.toExtend<ViewName>();
});
