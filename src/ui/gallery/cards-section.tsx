import { Kicker } from '../kicker/kicker';
import { Card } from '../card/card';
import { ResumeBar } from '../card/resume-bar';
import { TabBar } from '../card/tab-bar';

export function CardsSection() {
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Card>
        <Kicker tone="muted">Default</Kicker>
        <p>A plain card.</p>
      </Card>
      <Card tone="hot">
        <Kicker>Hot</Kicker>
        <p>A highlighted card.</p>
      </Card>
      <Card tone="analogy" as="aside">
        <Kicker tone="muted">Analogy</Kicker>
        <p>Think of a queue at a bakery.</p>
      </Card>
      <div style={{ width: 320, maxWidth: '100%' }}>
        <ResumeBar
          href="#resume"
          kicker="Resume"
          title="Designing a rate limiter with sliding windows and burst credits"
          ariaLabel="Resume: Designing a rate limiter, step 3"
        />
      </div>
      <nav aria-label="Tabs demo">
        <TabBar
          items={[
            { href: '#path', label: 'Path', current: true },
            { href: '#courses', label: 'Courses' },
            { href: '#review', label: 'Review', count: 7 },
            { href: '#mock', label: 'Mock' },
          ]}
          trailing={
            <details>
              <summary>More</summary>
              <a href="#faq">FAQ</a> <a href="#about">About</a>
            </details>
          }
        />
      </nav>
    </div>
  );
}
