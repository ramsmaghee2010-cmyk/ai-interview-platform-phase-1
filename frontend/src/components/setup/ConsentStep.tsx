'use client';

import { useState } from 'react';
import { ArrowLeftIcon, ArrowRightIcon, Badge, Banner, Button, Card, ErrorState, Skeleton } from '@/components/ui';
import { api, ApiError } from '@/lib/api/client';
import { useAsyncResource } from '@/lib/useAsyncResource';
import { useApp } from '@/state/AppProvider';
import { StepHeading } from './shared';
import s from './setup.module.css';

export function ConsentStep({ onAccepted, onBack }: { onAccepted: () => void; onBack: () => void }) {
  const app = useApp();
  const noticeRes = useAsyncResource(() => api.getConsentNotice(), 'notice', 'Could not load the notice.');
  const notice = noticeRes.data;
  const loading = noticeRes.loading;
  const loadError = noticeRes.error;
  const load = noticeRes.retry;
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function decide(accepted: boolean) {
    if (!notice) return;
    setBusy(accepted ? 'accept' : 'decline');
    setActionError(null);
    try {
      await app.decideConsent(accepted, notice.notice_version);
      if (accepted) onAccepted();
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : 'We could not save your choice.');
    } finally {
      setBusy(null);
    }
  }

  const status = app.server?.consent.status ?? 'not_asked';

  return (
    <div className={s.panel}>
      <StepHeading
        title="Before you start"
        lead="Please read this short notice. Your microphone stays off until you agree."
      />
      {loading ? (
        <Card><div className={s.notice} aria-busy="true"><Skeleton height={24} width="50%" /><Skeleton height={60} /><Skeleton height={60} /></div></Card>
      ) : loadError || !notice ? (
        <Card><ErrorState message={loadError ?? 'Could not load the notice.'} onRetry={load} /></Card>
      ) : (
        <>
          <Banner tone="warning" title="Draft notice" role="note">
            This notice is a draft awaiting owner approval. Retention period:{' '}
            <strong data-testid="retention-status">{notice.retention.text}</strong>. {notice.retention.note}
          </Banner>
          <Card>
            <div className={s.notice}>
              <div><Badge tone="warning">Draft for owner approval · version {notice.notice_version}</Badge></div>
              {notice.sections.map((sec) => (
                <section key={sec.id} className={s.noticeSection}>
                  <h2 style={{ fontSize: 'var(--text-md)' }}>{sec.heading}</h2>
                  <p>{sec.body}</p>
                </section>
              ))}
              <section className={s.noticeSection}>
                <h2 style={{ fontSize: 'var(--text-md)' }}>How long we keep it</h2>
                <p>Retention period: {notice.retention.text}.</p>
              </section>
            </div>
          </Card>
          {status === 'declined' ? (
            <Banner tone="info" title="You chose not to continue" role="status">
              Your microphone has not been turned on, and the interview can&apos;t go ahead without
              your agreement. You can change your mind at any time.
            </Banner>
          ) : null}
          {actionError ? <Banner tone="error">{actionError}</Banner> : null}
          <div className={s.actions}>
            <Button variant="ghost" onClick={onBack}><ArrowLeftIcon size={18} /> Back</Button>
            <div className={s.actionsRight}>
              <Button variant="secondary" onClick={() => decide(false)} loading={busy === 'decline'} disabled={busy !== null}>
                I do not agree
              </Button>
              <Button onClick={() => decide(true)} loading={busy === 'accept'} disabled={busy !== null} large>
                I agree and continue <ArrowRightIcon size={20} />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
