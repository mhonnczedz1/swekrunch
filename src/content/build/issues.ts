export type ContentIssue = {
  severity: 'error' | 'warning';
  /** Path relative to the repo root. */
  file: string;
  /** 1-based. */
  line: number;
  /** 1-based. */
  column: number;
  /** Plain words, never a raw Zod dump. */
  message: string;
};

/** `<file>:<line>:<column> <error|warning>: <message>`, the one format every content issue prints in. */
export function formatIssue(issue: ContentIssue): string {
  return `${issue.file}:${issue.line}:${issue.column} ${issue.severity}: ${issue.message}`;
}
