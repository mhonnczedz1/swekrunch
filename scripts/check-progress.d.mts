export function readHeader(markdown: string): {
  status: string;
  active: string;
  next: string;
  waitingOn: string;
};
export function checkProgress(root: string): string[];
