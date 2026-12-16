import { Card, Kicker } from '@/ui';
import { inlineText } from '../md/inline-text';
import { CHEAT_COPY } from './copy';
import type { SavedRuleEntry } from './join';
import styles from './cheat-sheet-page.module.css';

/** The side panel card on Path home. */
export function CheatSheetCard({ count, latest }: { count: number; latest: SavedRuleEntry | null }) {
  return (
    <Card>
      <Kicker tone="muted">{CHEAT_COPY.card.kicker}</Kicker>
      <p className={styles.cardText}>
        {latest ? CHEAT_COPY.card.summary(count, inlineText(latest.text)) : CHEAT_COPY.empty}
      </p>
    </Card>
  );
}
