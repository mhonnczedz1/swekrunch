// Placeholders. Task 15 replaces their bodies with the real art.
export function FinishScene(props: { courseId: string; unitId: string; lessonId: string }) {
  return <div data-lesson={props.lessonId} aria-hidden="true" data-seam="finish-scene" style={{ width: 360, maxWidth: '100%', height: 220 }} />;
}

export function FeedbackArt(props: { tone: 'ok' | 'bad' }): null {
  void props.tone;
  return null;
}
