'use client';

import { Badge, Button, Card, CheckIcon, ErrorState, InfoIcon, Skeleton } from '@/components/ui';
import { DeleteDataButton } from '@/components/layout/Layout';
import { api } from '@/lib/api/client';
import { useAsyncResource } from '@/lib/useAsyncResource';
import { useApp } from '@/state/AppProvider';
import { StepHeading } from './shared';
import s from './setup.module.css';

export function DoneState({ onChange }: { onChange: () => void }) {
  const app = useApp();
  const iid = app.server?.latest_interview_id ?? null;
  const token = app.session?.token ?? null;
  const res = useAsyncResource(
    () => api.getInterview(iid as string, token as string),
    iid && token ? `interview:${iid}` : null,
    'Could not load your saved set-up.',
  );
  const error = res.error;
  const load = res.retry;
  const interview = res.data;

  const snap = interview?.config_snapshot;

  return (
    <div className={s.panel}>
      <div className={s.doneHero}>
        <span className={s.doneIcon}><CheckIcon size={28} /></span>
        <StepHeading title="Set-up confirmed" lead="Your set-up is saved for this session." />
      </div>

      {error ? (
        <Card><ErrorState title="We couldn't load your saved set-up" message={error} onRetry={load} /></Card>
      ) : !snap ? (
        <Card><div aria-busy="true" style={{ display: 'grid', gap: 12 }}><Skeleton height={20} width="40%" /><Skeleton height={20} /><Skeleton height={20} /></div></Card>
      ) : (
        <Card>
          <div className={s.reviewHead}>
            <h2>Saved configuration</h2>
            <Badge tone="neutral">Config {snap.config_version} (draft)</Badge>
          </div>
          <dl className={s.dl} data-testid="saved-config">
            <dt>Type</dt><dd>Role and level</dd>
            <dt>Role</dt><dd>{snap.role.label}</dd>
            <dt>Level</dt><dd>{snap.level.label}</dd>
            <dt>Duration</dt><dd>{snap.duration_minutes} minutes</dd>
            <dt>Phases</dt>
            <dd>
              <ol className={s.phaseList}>
                {snap.phases.map((p) => <li key={p.id}>{p.label}</li>)}
              </ol>
              <span className={s.lead}>Phase names are placeholders pending the approved list.</span>
            </dd>
          </dl>
        </Card>
      )}

      <Card tone="sunken">
        <div className={s.statusPanel} role="status" data-testid="build-status-panel">
          <InfoIcon size={22} style={{ flex: 'none', marginTop: 2 }} />
          <div>
            <h2 style={{ fontSize: 'var(--text-lg)' }}>Status of this build</h2>
            <p>
              The live interview and the report are not part of this build yet. Your set-up is saved, and
              nothing further can be started from here.
            </p>
          </div>
        </div>
      </Card>

      <div className={s.actions}>
        <Button variant="secondary" onClick={onChange}>Change set-up</Button>
        <DeleteDataButton />
      </div>
    </div>
  );
}
