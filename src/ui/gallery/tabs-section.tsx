'use client';

import { useState } from 'react';
import { Button } from '../button/button';
import { Tabs } from '../tabs/tabs';

const LANGS = [
  { value: 'pseudo', label: 'Pseudo' },
  { value: 'python', label: 'Python' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'go', label: 'Go' },
] as const;

type Lang = (typeof LANGS)[number]['value'];

export function TabsSection() {
  const [lang, setLang] = useState<Lang>('pseudo');
  const [changes, setChanges] = useState(0);
  const current = LANGS.find((l) => l.value === lang)!;

  return (
    <div data-change-count={changes}>
      <Tabs
        label="Example language"
        options={LANGS}
        value={lang}
        onChange={(v) => {
          setChanges((n) => n + 1);
          setLang(v);
        }}
      >
        <p style={{ margin: 0 }}>{current.label} panel</p>
      </Tabs>
      <p>
        <Button variant="quiet" onClick={() => setLang('python')}>
          Set from store: Python
        </Button>
      </p>
    </div>
  );
}
