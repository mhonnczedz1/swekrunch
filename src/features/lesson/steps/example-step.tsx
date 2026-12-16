import type { LessonFigures } from '@/content/figures';
import type { ExampleStep } from '@/content/schema';
import type { ExampleCode } from '@/content/types';
import { pseudoTokens } from '@/features/puzzle/pseudo';
import { Tabs } from '@/ui';
import { LESSON_COPY } from '../copy';
import { StepBody, StepHeading } from './common';
import styles from './example-probe.module.css';

export type ExampleLang = 'pseudo' | 'python' | 'javascript' | 'go';

const LABELS: Record<ExampleLang, string> = { pseudo: 'Pseudo', python: 'Python', javascript: 'JavaScript', go: 'Go' };
const REAL: readonly ExampleLang[] = ['python', 'javascript', 'go'];

export function ExampleView(props: {
  step: ExampleStep;
  figures: LessonFigures;
  exampleCode: ExampleCode | null;
  lang: ExampleLang;
  onLang(lang: ExampleLang): void;
}) {
  const { step, figures, exampleCode, lang, onLang } = props;
  const langs: ExampleLang[] = exampleCode ? ['pseudo', ...REAL] : ['pseudo'];
  const shown: ExampleLang = langs.includes(lang) ? lang : 'pseudo';
  return (
    <>
      <StepHeading kicker={LESSON_COPY.kickers.example}>{step.title}</StepHeading>
      <StepBody source={step.body} figures={figures} figure={step.figure} />
      <Tabs label={LESSON_COPY.exampleTabs} options={langs.map((l) => ({ value: l, label: LABELS[l] }))} value={shown} onChange={onLang}>
        <pre className={styles.code}>
          <code>
            {shown === 'pseudo' || !exampleCode
              ? pseudoTokens(step.pseudo).map((t, i) =>
                  t.kw ? (
                    <span key={i} data-kw="">
                      {t.text}
                    </span>
                  ) : (
                    t.text
                  ),
                )
              : exampleCode[shown]}
          </code>
        </pre>
      </Tabs>
    </>
  );
}
