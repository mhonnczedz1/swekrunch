'use client';

import { GALLERY_DEMOS } from './demos';
import { GALLERY_SECTIONS } from './sections';

export function Gallery() {
  return (
    <main>
      <h1 style={{ paddingInline: 'var(--page-pad)' }}>Component gallery</h1>
      {GALLERY_SECTIONS.map(({ id, title }) => {
        const Demo = GALLERY_DEMOS[id];
        return (
          <section key={id} data-section={id} aria-labelledby={`gallery-${id}`} style={{ paddingInline: 'var(--page-pad)' }}>
            <h2 id={`gallery-${id}`}>{title}</h2>
            <Demo />
          </section>
        );
      })}
    </main>
  );
}
