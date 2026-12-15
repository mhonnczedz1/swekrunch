import { expectTypeOf, test } from 'vitest';
import type { query, useView } from '..';
import type { SummaryView } from './basics';
import type { CheatSheetView } from './cheat-sheet';
import type { ViewName, ViewResult } from './index';
import type { LessonRunsView } from './lesson-runs';

test('view types', () => {
  expectTypeOf<ViewResult<'lessonRuns'>>().toEqualTypeOf<LessonRunsView>();
  expectTypeOf<ViewResult<'cheatSheet'>>().toEqualTypeOf<CheatSheetView>();
  expectTypeOf<'lessonRuns'>().toExtend<ViewName>();
  expectTypeOf<ViewResult<'summary'>>().toEqualTypeOf<SummaryView>();
  expectTypeOf<ReturnType<typeof query<'summary'>>>().toEqualTypeOf<Promise<SummaryView>>();
  expectTypeOf<ReturnType<typeof useView<'summary'>>>().toEqualTypeOf<SummaryView | undefined>();
  expectTypeOf<'summary'>().toExtend<ViewName>();
  expectTypeOf<'nope'>().not.toExtend<ViewName>();
});
