import { DEFS_ID, DEFS_SVG } from '../core/svg.ts';

/** Inserts the shared defs at the start of `doc.body` once. Later calls do nothing, and the defs are never removed. */
export function ensureDefs(doc: Document = document): void {
  if (doc.getElementById(DEFS_ID)) return;
  doc.body.insertAdjacentHTML('afterbegin', DEFS_SVG);
}
