'use client';

import { useState } from 'react';
import { Button } from '../button/button';
import { Kicker } from '../kicker/kicker';
import { Popover, PopoverBody, PopoverTitle } from '../popover/popover';
import type { PopoverCloseReason } from '../popover/popover';

const NAMES = ['Queue Quarter', 'Cache Corner', 'Index Isle'];
const building = {
  display: 'block',
  width: 46,
  height: 58,
  minHeight: 44,
  margin: '0 0 40px',
  background: 'var(--soft)',
  border: '1.5px solid var(--line)',
  borderRadius: 'var(--radius)',
  cursor: 'pointer',
} as const;

export function PopoverSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [column, setColumn] = useState<HTMLElement | null>(null);
  const [reason, setReason] = useState<PopoverCloseReason | 'none'>('none');

  const toggle = (i: number, el: HTMLElement) => {
    setAnchorEl(el);
    setOpenIndex((cur) => (cur === i ? null : i));
  };

  return (
    <div data-close-reason={reason}>
      <div
        ref={setColumn}
        data-popover-column
        style={{ height: 260, overflowY: 'auto', border: '1.5px solid var(--line)', padding: 12, position: 'relative' }}
      >
        <div style={{ height: 120 }} />
        {NAMES.map((name, i) => (
          <button
            key={name}
            type="button"
            data-building
            aria-label={name}
            aria-expanded={openIndex === i}
            style={{ ...building, marginLeft: i === 2 ? 'auto' : i * 60 }}
            onClick={(e) => toggle(i, e.currentTarget)}
          />
        ))}
        <div style={{ height: 240 }} />
      </div>
      <Popover
        open={openIndex !== null}
        anchor={anchorEl}
        label={openIndex === null ? NAMES[0] : NAMES[openIndex]}
        scrollContainer={column}
        onClose={(r) => {
          setReason(r);
          setOpenIndex(null);
        }}
      >
        <Kicker tone="accent">District 2</Kicker>
        <PopoverTitle>{openIndex === null ? NAMES[0] : NAMES[openIndex]}</PopoverTitle>
        <PopoverBody>Pick up where you left off.</PopoverBody>
        <p style={{ margin: '10px 0 0' }}>
          <Button size="md" onClick={() => setOpenIndex(null)}>
            Resume
          </Button>
        </p>
      </Popover>
      <p>
        <Button variant="quiet">After the popover</Button>
      </p>
    </div>
  );
}
