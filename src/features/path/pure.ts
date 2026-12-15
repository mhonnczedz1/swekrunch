// The pure API: no React, no CSS modules. The lesson player's finish screen imports this entry
// (`@/features/path/pure`) so it does not pull the components into its bundle.
export { buildPathModel, noMastery } from './model';
export type {
  BuildingState,
  LandmarkState,
  Level,
  MasteryLookup,
  PathContent,
  PathCourse,
  PathLesson,
  PathModel,
  PathProgress,
  PathUnit,
} from './model';
export { bannerLines, buildingLabel, unitCaption } from './labels';
export { ISLAND_PAD, ISLAND_U, islandScene, slotLayout } from './island-scene';
export type { IslandBlock, IslandBuilding, IslandItem, IslandScene, Vec3 } from './island-scene';
export { SEEN_KEY, earnedIds, parseSeen, snapshotOf } from './earned';
export type { SeenSnapshot } from './earned';
export { hitBox } from './hit-box';
export { diagnosticHref, lessonHref, reviewHref } from './routes';
export type { UnitRef } from './routes';
export { STEP_LABELS, contentSteps, stepBars, stepPosition } from './steps';
export type { LessonStep, StepKindName, StepPosition, StepsLookup } from './steps';
export { resumeCopy, resumeTarget } from './screen/resume';
export type { ResumeCopy, ResumeTarget } from './screen/resume';
export { noNextReview, popoverContent, relativeDay } from './popover/content';
export type {
  NextReviewLookup,
  PopoverAction,
  PopoverActionKind,
  PopoverContent,
  PopoverInput,
} from './popover/content';
