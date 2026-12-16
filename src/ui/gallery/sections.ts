// The gallery's section list. No components and no imports, so Playwright specs can import it.
// Each component task appends one entry here and one Demo in demos.tsx.
export const GALLERY_SECTIONS = [
  { id: 'tokens', title: 'Color tokens' },
  { id: 'buttons', title: 'Buttons, kicker, and choices' },
  { id: 'feedback-dialog', title: 'Sheet and feedback dialog' },
  { id: 'popover', title: 'Popover' },
  { id: 'tabs', title: 'Tabs' },
  { id: 'progress', title: 'Step progress and progress bar' },
  { id: 'hints', title: 'Hint control' },
  { id: 'cards', title: 'Cards, resume bar, and tab bar' },
  { id: 'figures', title: 'Figure primitives' },
  { id: 'motion', title: 'Motion tokens and shared animations' },
] as const;

export type GallerySectionId = (typeof GALLERY_SECTIONS)[number]['id'];
