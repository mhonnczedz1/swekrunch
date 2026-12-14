'use client';

import { useId, useState } from 'react';
import { Button } from '../button/button';
import { FeedbackDialog } from '../feedback-dialog/feedback-dialog';
import { Sheet } from '../sheet/sheet';

const LONG_MESSAGE =
  'A queue hands work to consumers one item at a time, so a slow consumer makes the line grow instead of making the producer wait. ' +
  'That is the point of putting one between them, but it also means the depth of the queue is the number to watch. ' +
  'If depth keeps climbing, add consumers or shed load. If it stays flat, the system is keeping up, and the extra consumers are only costing you money. ' +
  'Think about which of those two worlds the question describes before you pick an answer.';

export function DialogSection() {
  const [open, setOpen] = useState(false);
  const [advanced, setAdvanced] = useState(0);
  const [dismissed, setDismissed] = useState(0);
  const [removeCheck, setRemoveCheck] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const inputId = useId();
  const titleId = useId();

  return (
    <div data-advanced={advanced} data-dismissed={dismissed}>
      <label style={{ display: 'block', marginBlock: 12 }}>
        <input type="checkbox" checked={removeCheck} onChange={(e) => setRemoveCheck(e.target.checked)} /> Remove check
        button on action
      </label>
      <p style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {removeCheck && advanced > 0 ? null : (
          <Button
            variant="secondary"
            onClick={(e) => {
              e.currentTarget.focus(); // Safari does not focus a button on click
              setOpen(true);
            }}
          >
            Check
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={(e) => {
            e.currentTarget.focus();
            setSheetOpen(true);
          }}
        >
          Open sheet
        </Button>
      </p>
      <FeedbackDialog
        open={open}
        tone="bad"
        title="Not quite."
        message={LONG_MESSAGE}
        note="Try once more. Take your time."
        actionLabel="Try again"
        art={<div style={{ width: 72, height: 72, background: 'var(--soft)', borderRadius: 'var(--radius)' }} />}
        onAction={() => {
          setAdvanced((n) => n + 1);
          setOpen(false);
        }}
        onDismiss={() => {
          setDismissed((n) => n + 1);
          setOpen(false);
        }}
      />
      <div data-demo="sheet-input">
        <Sheet
          open={sheetOpen}
          onDismiss={() => setSheetOpen(false)}
          labelledBy={titleId}
          footer={
            <Button size="lg" style={{ width: '100%' }} onClick={() => setSheetOpen(false)}>
              Save
            </Button>
          }
        >
          <div style={{ padding: 22 }}>
            <h2 id={titleId} style={{ margin: 0 }}>
              Name your build
            </h2>
            <label htmlFor={inputId} style={{ display: 'block', marginBlock: 8 }}>
              Name
            </label>
            <input id={inputId} type="text" style={{ width: '100%', minHeight: 44, font: 'inherit', boxSizing: 'border-box' }} />
          </div>
        </Sheet>
      </div>
    </div>
  );
}
