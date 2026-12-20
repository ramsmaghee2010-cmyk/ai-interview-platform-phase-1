'use client';

import { useState } from 'react';
import { ArrowLeftIcon, Banner, Button, Card, CheckIcon, EditIcon } from '@/components/ui';
import { ApiError } from '@/lib/api/client';
import { AI_DISCLOSURE } from '@/lib/config';
import { levelLabel } from '@/lib/levels';
import { useApp } from '@/state/AppProvider';
import { StepHeading } from './shared';
import type { StepId } from './steps';
import s from './setup.module.css';

export function ReviewStep({
  onConfirmed,
  onBack,
  onEdit,
}: {
  onConfirmed: () => void;
  onBack: () => void;
  onEdit: (step: StepId) => void;
}) {
  const app = useApp();
  const p = app.server?.profile;
  const { setup } = app.draft;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const roleText = setup.roleId === 'custom' ? setup.customRole.trim() : setup.roleLabel;

  async function confirm() {
    if (setup.level === '' || setup.duration === '' || setup.roleId === '') return;
    setBusy(true);
    setError(null);
    try {
      await app.confirmSetup({
        mode: 'role',
        role_id: setup.roleId,
        ...(setup.roleId === 'custom' ? { custom_role: setup.customRole.trim() } : {}),
        level: setup.level,
        duration_minutes: setup.duration,
      });
      onConfirmed();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'We could not confirm your set-up.');
      setBusy(false);
    }
  }

  return (
    <div className={s.panel}>
      <StepHeading title="Review your set-up" lead="Check everything, change anything, then confirm." />
      <Banner tone="info" role="note">{AI_DISCLOSURE}</Banner>

      <Card>
        <div className={s.reviewHead}>
          <h2>Profile</h2>
          <Button variant="secondary" onClick={() => onEdit('profile')} aria-label="Edit profile"><EditIcon size={16} /> Edit</Button>
        </div>
        {p ? (
          <dl className={s.dl}>
            <dt>Name</dt><dd>{p.name}</dd>
            <dt>I am a</dt><dd style={{ textTransform: 'capitalize' }}>{p.candidate_type}</dd>
            <dt>Experience</dt><dd>{p.years_experience} years</dd>
            <dt>Target roles</dt><dd>{p.target_roles.join(', ')}</dd>
            <dt>Key skills</dt><dd>{p.key_skills.join(', ')}</dd>
          </dl>
        ) : null}
      </Card>

      <Card>
        <div className={s.reviewHead}>
          <h2>Consent and audio check</h2>
          <Button variant="secondary" onClick={() => onEdit('consent')} aria-label="Edit consent and audio check"><EditIcon size={16} /> Edit</Button>
        </div>
        <dl className={s.dl}>
          <dt>Notice</dt><dd>Accepted (draft notice {app.server?.consent.notice_version})</dd>
          <dt>Audio check</dt><dd><span className={s.statusRow}><CheckIcon size={16} /> Passed</span></dd>
        </dl>
      </Card>

      <Card>
        <div className={s.reviewHead}>
          <h2>Interview</h2>
          <Button variant="secondary" onClick={() => onEdit('setup')} aria-label="Edit interview set-up"><EditIcon size={16} /> Edit</Button>
        </div>
        <dl className={s.dl}>
          <dt>Type</dt><dd>Role and level</dd>
          <dt>Role</dt><dd>{roleText}</dd>
          <dt>Level</dt><dd>{setup.level ? levelLabel(setup.level) : ''}</dd>
          <dt>Duration</dt><dd>{setup.duration} minutes</dd>
        </dl>
      </Card>

      {error ? <Banner tone="error">{error}</Banner> : null}
      <div className={s.actions}>
        <Button variant="ghost" onClick={onBack}><ArrowLeftIcon size={18} /> Back</Button>
        <Button onClick={confirm} loading={busy} large>Confirm set-up</Button>
      </div>
    </div>
  );
}
