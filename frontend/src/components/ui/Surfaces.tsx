'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { CheckIcon } from './Icons';
import s from './ui.module.css';

export function Card({
  children,
  padding = 'md',
  tone = 'default',
  as: Tag = 'div',
  className,
  ...rest
}: {
  children: ReactNode;
  padding?: 'sm' | 'md' | 'lg';
  tone?: 'default' | 'sunken' | 'raised';
  as?: 'div' | 'section' | 'article';
  className?: string;
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag
      className={[s.surface, s[`pad-${padding}`], tone !== 'default' ? s[`tone-${tone}`] : '', className ?? ''].join(' ')}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Native <dialog> (modal): built-in focus trap and Escape; we restore focus on close. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      opener.current = document.activeElement as HTMLElement | null;
      el.showModal();
    } else if (!open && el.open) {
      el.close();
      opener.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleClose = () => {
      onClose();
      opener.current?.focus();
    };
    el.addEventListener('close', handleClose);
    return () => el.removeEventListener('close', handleClose);
  }, [onClose]);

  return (
    <dialog ref={ref} className={s.dialog} aria-labelledby={titleId}>
      {open ? (
        <div className={s.dialogInner}>
          <h2 id={titleId}>{title}</h2>
          <div>{children}</div>
          <div className={s.dialogActions}>{actions}</div>
        </div>
      ) : null}
    </dialog>
  );
}

export interface StepperStep {
  id: string;
  label: string;
  state: 'complete' | 'current' | 'upcoming';
  /** Only provided for steps the user may jump to. Others render as non-interactive text. */
  onSelect?: () => void;
}

export function Stepper({ steps, label }: { steps: StepperStep[]; label: string }) {
  return (
    <nav aria-label={label}>
      <ol className={s.stepper}>
        {steps.map((st, i) => {
          const cls = `${s.step} ${st.state === 'complete' ? s.stepComplete : ''} ${st.state === 'current' ? s.stepCurrent : ''}`;
          const inner = (
            <>
              <span className={s.stepNum} aria-hidden="true">
                {st.state === 'complete' ? <CheckIcon size={14} strokeWidth={3} /> : i + 1}
              </span>
              <span>{st.label}</span>
              <span className="visually-hidden">
                {st.state === 'complete' ? ' (completed)' : st.state === 'current' ? ' (current step)' : st.onSelect ? ' (available)' : ' (not reached yet)'}
              </span>
            </>
          );
          return (
            <li key={st.id} className={cls} aria-current={st.state === 'current' ? 'step' : undefined}>
              {st.onSelect && st.state !== 'current' ? (
                <button type="button" className={s.stepBtn} onClick={st.onSelect}>{inner}</button>
              ) : (
                <span className={s.stepStatic}>{inner}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export interface JourneyStage {
  id: string;
  label: string;
  status: 'current' | 'done' | 'unavailable';
}

/** Progress across Set-up, Interview, Report. Later stages are non-interactive status only. */
export function ProgressIndicator({ stages }: { stages: JourneyStage[] }) {
  return (
    <ol className={s.journey} aria-label="Overall progress">
      {stages.map((st) => (
        <li
          key={st.id}
          className={`${s.journeyItem} ${st.status === 'current' ? s.journeyCurrent : ''} ${st.status === 'done' ? s.journeyDone : ''}`}
          aria-current={st.status === 'current' ? 'step' : undefined}
        >
          <span className={s.journeyBar} aria-hidden="true" />
          <span className={s.journeyName}>{st.label}</span>
          <span className={s.journeyStatus}>
            {st.status === 'current' ? 'In progress' : st.status === 'done' ? 'Complete' : 'Not available in this build'}
          </span>
        </li>
      ))}
    </ol>
  );
}

const BARS = 16;

export function LevelMeter({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(1, value));
  const on = Math.round(v * BARS);
  return (
    <div
      className={s.meter}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
    >
      {Array.from({ length: BARS }, (_, i) => (
        <span key={i} className={`${s.meterBar} ${i < on ? s.meterBarOn : ''}`} style={{ height: `${30 + (i / BARS) * 70}%` }} />
      ))}
    </div>
  );
}
