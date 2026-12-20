'use client';

import { forwardRef, useEffect, useRef, type ReactNode } from 'react';
import { Banner } from '@/components/ui';
import s from './setup.module.css';

/** Step heading: receives focus when the step mounts so screen readers announce the change. */
export function StepHeading({ title, lead }: { title: string; lead?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div className={s.stepHead}>
      <h1 ref={ref} tabIndex={-1}>{title}</h1>
      {lead ? <p className={s.lead}>{lead}</p> : null}
    </div>
  );
}

export interface FieldProblem {
  fieldId: string;
  message: string;
}

/** Error summary: receives focus when it appears; each item links to its field. */
export const ErrorSummary = forwardRef<HTMLDivElement, { problems: FieldProblem[] }>(
  function ErrorSummary({ problems }, ref) {
    if (problems.length === 0) return null;
    return (
      <div ref={ref} tabIndex={-1} className={s.summaryErr} aria-labelledby="error-summary-title">
        <Banner tone="error" role="alert">
          <p id="error-summary-title" style={{ fontWeight: 600 }}>
            Please fix {problems.length === 1 ? 'this' : 'these'} before continuing:
          </p>
          <ul>
            {problems.map((p) => (
              <li key={p.fieldId}>
                <a
                  href={`#${p.fieldId}`}
                  onClick={(e) => {
                    e.preventDefault();
                    const el = document.getElementById(p.fieldId);
                    el?.focus();
                    el?.scrollIntoView({ block: 'center' });
                  }}
                >
                  {p.message}
                </a>
              </li>
            ))}
          </ul>
        </Banner>
      </div>
    );
  },
);
