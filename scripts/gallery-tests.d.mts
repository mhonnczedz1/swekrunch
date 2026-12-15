export function planGalleryRun(options: { ci: boolean; args: string[] }): {
  playwrightArgs: string[];
  note: string | null;
};
