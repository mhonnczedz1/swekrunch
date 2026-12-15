'use client';

import { useState } from 'react';
import { Button } from '../button/button';
import { HintControl } from '../hint/hint-control';
import type { HintLevel } from '../hint/copy';

export function HintSection() {
  const [level, setLevel] = useState<HintLevel>(0);
  const [requests, setRequests] = useState<number[]>([]);
  const [hidden, setHidden] = useState(false);
  return (
    <div data-requests={requests.join(',')}>
      <HintControl
        hints={['Think about what repeats.', 'Try a map keyed by the value.']}
        level={level}
        answerNote="Use a hash map to count each value in one pass."
        hidden={hidden}
        onRequest={(next) => {
          setRequests((r) => [...r, next]);
          setLevel(next);
        }}
      />
      <p>
        <Button variant="quiet" aria-pressed={hidden} onClick={() => setHidden((h) => !h)}>
          Hide
        </Button>
      </p>
    </div>
  );
}
