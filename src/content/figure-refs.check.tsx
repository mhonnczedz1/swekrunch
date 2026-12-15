// Run by `npm run content:check`: every figure a lesson names exists and renders with its props.
import { expect, it } from 'vitest';
import { formatIssue } from './build/issues.ts';
import { checkFigureRefs } from './figure-check.ts';
import figureRefs from './generated/figure-refs.ts';
import { content } from './index.ts';

it('every figure ref in every lesson is valid', async () => {
  const issues = await checkFigureRefs(figureRefs, (id) => content.loadLessonFigures(id));
  expect(issues.map(formatIssue)).toEqual([]);
}, 30_000); // imports every lesson's figures (and the voxel engine), which is slow on a cold or busy machine
