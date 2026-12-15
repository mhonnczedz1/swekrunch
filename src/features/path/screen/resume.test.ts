// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { ev, resetFixtures } from '@/store/testing/fixtures';
import { buildPathModel, noMastery } from '../model';
import { lessonHref } from '../routes';
import { fixtureContent, lessonsFixture } from '../testing/fixtures';
import { resumeCopy, resumeTarget } from './resume';

beforeEach(resetFixtures);

function modelFor(events: Parameters<typeof lessonsFixture>[0] = []) {
  const lessons = lessonsFixture(events);
  return { model: buildPathModel(fixtureContent(), { lessons, mastery: noMastery }), lessons };
}

describe('resumeTarget', () => {
  it('resumes the in-progress lesson', () => {
    const { model, lessons } = modelFor([ev('lesson.step', { lesson: 'hm-3', stepId: 's2', stepKind: 'read' })]);
    const unit = model.units.find((u) => u.id === 'hash-maps')!;
    expect(resumeTarget(model, lessons.upNext)).toEqual({
      reason: 'resume',
      unit,
      lessonId: 'hm-3',
      title: unit.lessons[2]!.title,
    });
  });
  it('is the next lesson with no events', () => {
    const { model, lessons } = modelFor();
    const t = resumeTarget(model, lessons.upNext);
    expect(t?.reason).toBe('next');
    expect(t?.unit.id).toBe('arrays');
    expect(t?.lessonId).toBe('arr-1');
  });
  it('is null for null or an undrawn lesson', () => {
    const { model } = modelFor();
    expect(resumeTarget(model, null)).toBeNull();
    expect(resumeTarget(model, { lesson: 'nope', reason: 'next' })).toBeNull();
  });
});

describe('resumeCopy', () => {
  const { model, lessons } = modelFor([ev('lesson.step', { lesson: 'hm-3', stepId: 's2', stepKind: 'read' })]);
  const resume = resumeTarget(model, lessons.upNext)!;
  const next = resumeTarget(modelFor().model, modelFor().lessons.upNext)!;

  it('resume with a position', () => {
    expect(resumeCopy(resume, { n: 6, of: 9 })).toEqual({
      href: lessonHref(resume.unit, resume.lessonId),
      kicker: 'Resume · step 6 of 9',
      title: resume.title,
      actionLabel: 'Go',
      ariaLabel: `Resume ${resume.title}, step 6 of 9`,
    });
  });
  it('resume without a position', () => {
    const c = resumeCopy(resume, null);
    expect(c.kicker).toBe('Resume');
    expect(c.ariaLabel).toBe(`Resume ${resume.title}`);
  });
  it('next', () => {
    const c = resumeCopy(next, null);
    expect(c.kicker).toBe('Up next · Arrays');
    expect(c.ariaLabel).toBe(`Start ${next.title}, up next in Arrays`);
    expect(c.actionLabel).toBe('Go');
    expect(c.href).toBe(lessonHref(next.unit, next.lessonId));
  });
  it('shows no null, undefined, or NaN', () => {
    for (const c of [resumeCopy(resume, { n: 1, of: 2 }), resumeCopy(resume, null), resumeCopy(next, null)]) {
      expect(JSON.stringify(c)).not.toMatch(/null|undefined|NaN/);
    }
  });
});
