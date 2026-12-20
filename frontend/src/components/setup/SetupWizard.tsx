'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { PageShell } from '@/components/layout/Layout';
import {
  Button, Card, EmptyState, ErrorState, ProgressIndicator, Skeleton, Stepper, type StepperStep,
} from '@/components/ui';
import { ApiError } from '@/lib/api/client';
import { BRAND_NAME } from '@/lib/config';
import { useApp } from '@/state/AppProvider';
import { useState } from 'react';
import { AudioStep } from './AudioStep';
import { ConsentStep } from './ConsentStep';
import { DoneState } from './DoneState';
import { InterviewSetupStep } from './InterviewSetupStep';
import { ProfileStep } from './ProfileStep';
import { ReviewStep } from './ReviewStep';
import { STEP_IDS, STEP_LABELS, WIZARD_STEPS, parseStep, progressOf, resolveStep, stepHref, type StepId } from './steps';
import s from './setup.module.css';

export function SetupWizard() {
  const app = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const requested = parseStep(params.get('step'));
  const { status, session, server, draft, bootError } = app;
  const progress = progressOf(server, draft);
  const step = resolveStep(requested, progress);
  const ready = status === 'ready' && session !== null && server !== null;

  const go = (to: StepId) => router.push(stepHref(to));

  // Gate: redirect (replace) when the requested step is not yet reachable.
  useEffect(() => {
    if (ready && step !== requested) router.replace(stepHref(step));
    else if (ready && params.get('step') !== requested) router.replace(stepHref(requested));
  }, [ready, step, requested, params, router]);

  useEffect(() => {
    if (ready && step === requested) app.noteStep(step);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, step, requested]);

  useEffect(() => {
    document.title = `${STEP_LABELS[step]} · Set-up · ${BRAND_NAME}`;
  }, [step]);

  if (status === 'loading') {
    return (
      <PageShell narrow>
        <div className={s.wrap} aria-busy="true" aria-label="Loading set-up">
          <Skeleton height={28} width="60%" /><Skeleton height={120} /><Skeleton height={120} />
          <h1 className="visually-hidden">Loading set-up</h1>
        </div>
      </PageShell>
    );
  }

  if (!session) {
    return <NoSession />;
  }

  if (bootError || !server) {
    return (
      <PageShell narrow>
        <Card>
          <ErrorState
            headingLevel={1}
            title="We couldn't load your session"
            message={bootError?.message ?? 'Please try again.'}
            onRetry={() => {
              app.refresh().catch(() => undefined);
            }}
          />
        </Card>
      </PageShell>
    );
  }

  const idx = STEP_IDS.indexOf(step);
  const isDone = step === 'done';
  const steps: StepperStep[] = WIZARD_STEPS.map((id, i) => {
    const state: StepperStep['state'] = isDone ? 'complete' : id === step ? 'current' : i < idx ? 'complete' : 'upcoming';
    const reachable = resolveStep(id, progress) === id;
    return {
      id,
      label: STEP_LABELS[id],
      state,
      onSelect: reachable && id !== step ? () => go(id) : undefined,
    };
  });

  return (
    <PageShell narrow>
      <div className={s.wrap}>
        <div className={s.top}>
          <ProgressIndicator
            stages={[
              { id: 'setup', label: 'Set-up', status: isDone ? 'done' : 'current' },
              { id: 'interview', label: 'Interview', status: 'unavailable' },
              { id: 'report', label: 'Report', status: 'unavailable' },
            ]}
          />
          <Stepper label="Set-up steps" steps={steps} />
        </div>
        {step === 'profile' && <ProfileStep onDone={() => go('consent')} />}
        {step === 'consent' && <ConsentStep onAccepted={() => go('audio')} onBack={() => go('profile')} />}
        {step === 'audio' && <AudioStep onDone={() => go('setup')} onBack={() => go('consent')} />}
        {step === 'setup' && <InterviewSetupStep onDone={() => go('review')} onBack={() => go('audio')} />}
        {step === 'review' && (
          <ReviewStep onConfirmed={() => go('done')} onBack={() => go('setup')} onEdit={(to) => go(to)} />
        )}
        {step === 'done' && <DoneState onChange={() => go('setup')} />}
      </div>
    </PageShell>
  );
}

function NoSession() {
  const app = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function start() {
    setBusy(true);
    setError(null);
    try {
      await app.startGuest();
      router.replace('/setup?step=profile');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'We could not start a session.');
      setBusy(false);
    }
  }
  return (
    <PageShell narrow>
      <Card>
        <EmptyState
          headingLevel={1}
          title="No session yet"
          description={app.flash ?? 'Start as a guest to begin your set-up. No sign-up needed.'}
          action={<Button onClick={start} loading={busy}>Start as guest</Button>}
        />
        {error ? <p role="alert" style={{ textAlign: 'center', color: 'var(--color-text-danger)' }}>{error}</p> : null}
      </Card>
    </PageShell>
  );
}
