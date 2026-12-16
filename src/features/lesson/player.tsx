'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LessonFigures } from '@/content/figures';
import { useActiveTime } from '@/features/activity/use-active-time';
import { requestPersistentStorage } from '@/shell/persist-storage';
import { Button, StepProgress } from '@/ui';
import type { StepState } from '@/ui';
import { LESSON_COPY, stepLabel } from './copy';
import { createDraftSaver, draftKey, emptyDraft, parseDraft } from './draft';
import type { LessonDraft } from './draft';
import { useLessonIO } from './io';
import styles from './player.module.css';
import { EMPTY_RESULTS, buildSteps, mergeResults, primaryAction, showSkip, startIndex } from './run';
import type { ProbeRating, RunResults } from './run';
import { FinishScreen } from './finish';
import { play, useFadeOnChange } from './lesson-motion';
import type { BuiltLesson } from '@/content/types';
import { BuildView } from './steps/build-step';
import { CheckView } from './steps/check-step';
import type { StepAction } from './steps/step-context';
import { useStepContext } from './steps/use-step-context';
import { useStepBlock } from './steps/use-step-block';
import { ExplainView, HookView } from './steps/reading-step';
import { ExampleView } from './steps/example-step';
import { PendingView, isPending } from './steps/pending-step';
import { ProbeView, probeStatus } from './steps/probe-step';
import { RuleView } from './steps/rule-step';
import { SeeView } from './steps/see-step';
import { WorkshopView } from './steps/workshop-step';

export { stepLabel } from './copy';
export { FinishScene, FeedbackArt } from './seams';
export { LESSON_COPY } from './copy';

export interface PlayerUnit {
  courseId: string;
  id: string;
  title: string;
  lessonIds: readonly string[];
}

/** "<unit title> · Lesson <n> of <m>" */
export function hookKicker(unit: PlayerUnit, lessonId: string): string {
  const at = unit.lessonIds.indexOf(lessonId);
  return `${unit.title} · Lesson ${at + 1} of ${unit.lessonIds.length}`;
}

function ActiveTime({ lessonId }: { lessonId: string }) {
  const io = useLessonIO();
  useActiveTime('lesson', lessonId, io.append);
  return null;
}

function scrollToTop() {
  try {
    window.scrollTo(0, 0);
  } catch {
    // no scrolling in this environment
  }
}

export function LessonPlayer(props: {
  lesson: BuiltLesson;
  figures: LessonFigures;
  unit: PlayerUnit;
  backHref: string;
  onExit(): void;
}) {
  const { lesson, figures, unit, backHref, onExit } = props;
  const io = useLessonIO();
  const lessonsView = io.useView('lessons');
  const runsView = io.useView('lessonRuns');
  const prefsView = io.useView('prefs');

  const [draft, setDraft] = useState<LessonDraft | null>(null);
  const draftRef = useRef<LessonDraft | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  // This session's results. Tasks 8 to 10 record into it so the screen never waits for the store.
  const [local, setLocal] = useState<RunResults>(EMPTY_RESULTS);
  const [stepAction, setStepAction] = useState<StepAction | null>(null);
  const { block, isBlocked } = useStepBlock();
  const [index, setIndex] = useState<number | null>(null);
  const [finished, setFinished] = useState<false | 'built' | 'practice'>(false);
  const doneRef = useRef(false);
  const [exiting, setExiting] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const prevKeys = useRef<string[] | null>(null);
  const loggedKey = useRef<string | null>(null);
  const [savedRules] = useState(() => new Set<string>());
  // Probe ratings picked in this mount, so the screen never waits for the store (Task 10).
  const [probeRated, setProbeRated] = useState<ReadonlyMap<string, ProbeRating>>(() => new Map());

  const markFailed = useCallback(() => setSaveFailed(true), []);
  const saver = useMemo(() => createDraftSaver({ setMeta: io.setMeta, onError: markFailed }), [io, markFailed]);

  useEffect(() => {
    // A closed tab never unmounts the player, so flush the draft on pagehide too.
    const onHide = () => void saver.flush();
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      void saver.flush();
    };
  }, [saver]);

  useEffect(() => {
    let live = true;
    io.getMeta(draftKey(lesson.id)).then(
      (text) => {
        if (!live) return;
        draftRef.current = parseDraft(text);
        setDraft(draftRef.current);
      },
      () => {
        if (!live) return;
        draftRef.current = emptyDraft();
        setDraft(draftRef.current);
      },
    );
    return () => {
      live = false;
    };
  }, [io, lesson.id]);

  const updateDraft = useCallback(
    (change: (d: LessonDraft) => LessonDraft) => {
      const next = change(draftRef.current ?? emptyDraft());
      draftRef.current = next;
      setDraft(next);
      saver.save(lesson.id, next);
    },
    [saver, lesson.id],
  );

  const ready = lessonsView !== undefined && runsView !== undefined && prefsView !== undefined && draft !== null;
  const run = runsView && Object.hasOwn(runsView.runs, lesson.id) ? runsView.runs[lesson.id] : undefined;
  const practice = draft?.practice ?? null;
  const base: RunResults = practice ?? run ?? EMPTY_RESULTS;
  const results = useMemo(() => mergeResults(base, local), [base, local]);
  const steps = useMemo(() => buildSteps(lesson.steps, results), [lesson.steps, results]);

  // A built lesson replays as Practice: start a fresh Practice run once.
  const startPractice = ready && !finished && run?.done === true && draft.practice === null;
  useEffect(() => {
    if (startPractice) updateDraft((d) => ({ ...d, practice: { ...EMPTY_RESULTS, startedAt: Date.now() } }));
  }, [startPractice, updateDraft]);

  // Where it opens is picked once, when everything is in (state derived during render).
  if (ready && index === null) {
    const at =
      lessonsView && Object.hasOwn(lessonsView.lessons, lesson.id)
        ? lessonsView.lessons[lesson.id]!
        : { lastStepId: null, stepsSeen: [] };
    setIndex(startPractice ? 0 : startIndex(steps, at));
  }

  const current = index === null ? undefined : steps[Math.min(index, steps.length - 1)];
  const at = index === null ? 0 : Math.min(index, steps.length - 1);

  useEffect(() => {
    if (!current || finished) return;
    if (loggedKey.current === current.key) return;
    loggedKey.current = current.key;
    Promise.resolve(
      io.append({ type: 'lesson.step', payload: { lesson: lesson.id, stepId: current.key, stepKind: current.kind } }),
    )
      // Ask the browser to keep the store once, after the first step (the helper remembers it asked).
      .then(() => void requestPersistentStorage())
      .catch(markFailed);
    scrollToTop();
    mainRef.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [current, finished, io, lesson.id, markFailed]);

  // A new step fades its content in. Nothing moves, because Next is pressed over and over.
  const stepRef = useFadeOnChange<HTMLDivElement>(current?.key ?? null);

  // An Again segment that just arrived pops in from its left edge. Segments already there, and a restored run, stay still.
  const stepKeys = steps.map((s) => s.key).join('\n');
  useEffect(() => {
    const keys = stepKeys === '' ? [] : stepKeys.split('\n');
    const before = prevKeys.current;
    prevKeys.current = keys;
    if (before === null || finished) return;
    const segs = headerRef.current?.querySelectorAll('ol > li');
    if (!segs) return;
    keys.forEach((key, i) => {
      if (!before.includes(key) && key.endsWith(':again')) play(segs[i], 'pop-enter', { origin: 'left center' });
    });
  }, [stepKeys, finished]);

  const isLast = at === steps.length - 1;
  const pending = current ? isPending(current.kind) : false;
  const probeRevealed = current?.kind === 'probe' && draft !== null ? draft.revealedProbes.includes(current.step.id) : false;
  const seeStep = current && current.kind === 'see' && current.step.kind === 'see' ? current.step : null;
  const seeDone =
    seeStep !== null && current !== undefined && draft !== null
      ? draft.seeDone.includes(current.key) || seeStep.frames.length <= 1
      : false;

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    const inPractice = draftRef.current?.practice != null;
    if (!inPractice) Promise.resolve(io.append({ type: 'lesson.done', payload: { lesson: lesson.id } })).catch(markFailed);
    updateDraft((d) => (inPractice ? { ...d, practice: null } : emptyDraft()));
    void saver.flush();
    setFinished(inPractice ? 'practice' : 'built');
  };
  const advance = () => {
    if (isLast) finish();
    else setIndex(at + 1);
  };
  const stepCtx = useStepContext({
    lessonId: lesson.id,
    io,
    draft,
    results,
    updateDraft,
    setLocal,
    onSaveFailed: markFailed,
    advance,
    bind: setStepAction,
    block,
  });
  const exit = async () => {
    setExiting(true);
    await saver.flush();
    onExit();
  };

  const onFrame = (frame: number) => {
    if (!current || !seeStep) return;
    const key = current.key;
    const last = seeStep.frames.length - 1;
    updateDraft((d) => ({
      ...d,
      seeFrames: { ...d.seeFrames, [key]: frame },
      seeDone: frame >= last && !d.seeDone.includes(key) ? [...d.seeDone, key] : d.seeDone,
    }));
  };

  let action: { kind: 'check' | 'continue' | 'finish'; enabled: boolean } = { kind: 'continue', enabled: false };
  let showSkipButton = false;
  if (current) {
    action = pending
      ? { kind: isLast ? 'finish' : 'continue', enabled: true } // TODO(Tasks 8 to 10): the real gates
      : primaryAction(current, results, {
          canCheck: stepAction?.key === current.key && stepAction.enabled,
          probeRevealed,
          seeDone,
          isLast,
        });
    showSkipButton = showSkip(current, results);
  }
  const probeRating: ProbeRating | undefined =
    current?.kind === 'probe'
      ? (probeRated.get(current.step.id) ?? (Object.hasOwn(results.probes, current.step.id) ? results.probes[current.step.id] : undefined))
      : undefined;
  const gateText = seeStep !== null && !seeDone ? LESSON_COPY.seeGate : '';
  const status = gateText || (saveFailed ? LESSON_COPY.saveFailed : '') || probeStatus(probeRating);

  const barSteps = steps.map((s, i) => ({
    id: s.key,
    label: stepLabel(s.kind),
    state: (i < at ? 'done' : i === at ? 'now' : 'todo') as StepState,
  }));

  let body: React.ReactNode = null;
  if (current && draft) {
    const step = current.step;
    if (current.kind === 'again' && stepCtx) {
      body = <CheckView key={current.key} ps={current} figures={figures} ctx={stepCtx} />;
    } else {
      switch (step.kind) {
        case 'hook':
          body = <HookView step={step} kicker={hookKicker(unit, lesson.id)} title={lesson.title} figures={figures} />;
          break;
        case 'explain':
          body = <ExplainView step={step} figures={figures} />;
          break;
        case 'see': {
          const frame = Object.hasOwn(draft.seeFrames, current.key) ? draft.seeFrames[current.key]! : 0;
          body = <SeeView key={current.key} step={step} figures={figures} frame={frame} onFrame={onFrame} />;
          break;
        }
        case 'check':
          if (current.kind === 'check' && stepCtx) body = <CheckView key={current.key} ps={current} figures={figures} ctx={stepCtx} />;
          break;
        case 'build':
          if (stepCtx) body = <BuildView key={current.key} id={step.id} step={step} figures={figures} ctx={stepCtx} />;
          break;
        case 'rule':
          body = (
            <RuleView
              key={current.key}
              step={step}
              lessonId={lesson.id}
              unitTitle={unit.title}
              questions={lesson.questions}
              figures={figures}
              savedRules={savedRules}
              onSaveFailed={markFailed}
            />
          );
          break;
        case 'example':
          body = (
            <ExampleView
              key={current.key}
              step={step}
              figures={figures}
              exampleCode={lesson.exampleCode}
              lang={prefsView?.exampleLang ?? 'pseudo'}
              onLang={(lang) => {
                Promise.resolve(io.append({ type: 'pref.example_lang', payload: { lang } })).catch(markFailed);
              }}
            />
          );
          break;
        case 'probe':
          body = (
            <ProbeView
              key={current.key}
              step={step}
              figures={figures}
              revealed={probeRevealed}
              rating={probeRating}
              onReveal={() => {
                const id = step.id;
                updateDraft((d) => (d.revealedProbes.includes(id) ? d : { ...d, revealedProbes: [...d.revealedProbes, id] }));
              }}
              onRate={(rating) => {
                const id = step.id;
                setProbeRated((m) => new Map(m).set(id, rating));
                Promise.resolve(io.append({ type: 'lesson.probe', payload: { lesson: lesson.id, probeId: id, rating } })).catch(markFailed);
              }}
            />
          );
          break;
        case 'workshop':
          body = <WorkshopView step={step} figures={figures} />;
          break;
        default:
          body = <PendingView ps={current} figures={figures} />;
      }
    }
  }

  const label = action.kind === 'check' ? LESSON_COPY.check : action.kind === 'finish' ? LESSON_COPY.finish : LESSON_COPY.continue;

  if (finished) {
    const group = Object.hasOwn(lessonsView?.units ?? {}, `${lesson.courseId}/${lesson.unitId}`)
      ? lessonsView!.units[`${lesson.courseId}/${lesson.unitId}`]
      : undefined;
    const alreadyBuilt = lessonsView && Object.hasOwn(lessonsView.lessons, lesson.id) ? lessonsView.lessons[lesson.id]!.status === 'built' : false;
    const viewBuilt = group?.built ?? 0;
    return (
      <div className={styles.frame}>
        <header className={styles.header}>
          <div className={styles.bar}>
            <StepProgress
              steps={steps.map((s) => ({ id: s.key, label: stepLabel(s.kind), state: 'done' as StepState }))}
              label={LESSON_COPY.progress}
              size="header"
            />
          </div>
        </header>
        <FinishScreen
          title={lesson.title}
          practice={finished === 'practice'}
          unit={unit}
          built={alreadyBuilt ? viewBuilt : viewBuilt + 1}
          total={group?.total ?? unit.lessonIds.length}
          rulesSaved={savedRules.size}
          backHref={backHref}
          courseId={lesson.courseId}
          lessonId={lesson.id}
        />
      </div>
    );
  }

  return (
    <div className={styles.frame} aria-busy={ready ? undefined : true}>
      {ready && !exiting ? <ActiveTime lessonId={lesson.id} /> : null}
      <header className={styles.header} ref={headerRef}>
        <button type="button" className={styles.exit} aria-label={LESSON_COPY.exit} onClick={() => void exit()}>
          <span aria-hidden="true">×</span>
        </button>
        <div className={styles.bar}>
          <StepProgress
            steps={barSteps}
            label={LESSON_COPY.progress}
            size="header"
            onJump={(i) => setIndex(i)}
          />
        </div>
      </header>
      <main className={styles.main} ref={mainRef}>
        {body ? (
          <div key={current?.key} ref={stepRef} data-step="">
            {body}
          </div>
        ) : null}
      </main>
      <footer className={styles.footer}>
        <div className={styles.status} aria-live="polite">
          {status}
        </div>
        <div className={styles.actions}>
          <span className={styles.back}>
            <Button variant="secondary" disabled={at === 0 || !current} onClick={() => setIndex(at - 1)}>
              {LESSON_COPY.back}
            </Button>
          </span>
          <span className={styles.grow} />
          {showSkipButton ? (
            <span className={styles.skip}>
              <Button variant="quiet" onClick={advance}>
                {LESSON_COPY.skip}
              </Button>
            </span>
          ) : null}
          <span className={styles.primary}>
            <Button
              size="lg"
              disabled={!current || !action.enabled}
              onClick={() => {
                if (isBlocked()) return;
                if (action.kind === 'check' && stepAction) stepAction.run();
                else advance();
              }}
            >
              {label}
            </Button>
          </span>
        </div>
      </footer>
    </div>
  );
}
