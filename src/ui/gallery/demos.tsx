'use client';

import type { ComponentType } from 'react';
import type { GallerySectionId } from './sections';
import { ButtonsSection } from './buttons-section';
import { CardsSection } from './cards-section';
import { DialogSection } from './dialog-section';
import { FiguresSection } from './figures-section';
import { HintSection } from './hint-section';
import { MotionSection } from './motion-section';
import { PopoverSection } from './popover-section';
import { ProgressSection } from './progress-section';
import { TabsSection } from './tabs-section';
import { TokensSection } from './tokens-section';

/** One Demo per section id. The type makes a missing or extra demo a type error. */
export const GALLERY_DEMOS: Record<GallerySectionId, ComponentType> = {
  tokens: TokensSection,
  buttons: ButtonsSection,
  'feedback-dialog': DialogSection,
  popover: PopoverSection,
  tabs: TabsSection,
  progress: ProgressSection,
  hints: HintSection,
  cards: CardsSection,
  figures: FiguresSection,
  motion: MotionSection,
};
