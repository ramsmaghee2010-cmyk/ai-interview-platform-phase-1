'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftIcon, ArrowRightIcon, Badge, Button, Card, ErrorState, RadioCardGroup, SelectField, Skeleton, TextField,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import type { LevelId } from '@/lib/api/types';
import { useAsyncResource } from '@/lib/useAsyncResource';
import { LIMITS } from '@/lib/config';
import { LEVELS } from '@/lib/levels';
import { validateCustomRole } from '@/lib/validation';
import { useApp } from '@/state/AppProvider';
import { ErrorSummary, StepHeading, type FieldProblem } from './shared';
import s from './setup.module.css';

const NOT_AVAILABLE = <Badge tone="neutral">Not available in this build</Badge>;

type Mode = 'role' | 'jd' | 'company_role';
type Errors = Partial<Record<'role' | 'customRole' | 'level' | 'duration', string>>;

export function InterviewSetupStep({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const app = useApp();
  const { setup } = app.draft;
  const rolesRes = useAsyncResource(() => api.getRoles(), 'roles', 'Could not load roles.');
  const roles = rolesRes.data?.roles ?? null;
  const rolesError = rolesRes.error;
  const loadRoles = rolesRes.retry;
  const [errors, setErrors] = useState<Errors>({});
  const summaryRef = useRef<HTMLDivElement>(null);
  const [focusTick, setFocusTick] = useState(0);
  const { updateSetup } = app;

  // Level: none preselected unless the candidate chose one at the Profile step.
  const chosenAtProfile = app.draft.profile.selectedLevel;
  useEffect(() => {
    if (setup.level === '' && chosenAtProfile) updateSetup({ level: chosenAtProfile });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (focusTick > 0) summaryRef.current?.focus();
  }, [focusTick]);

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e: Errors = {};
    if (!setup.roleId) e.role = 'Choose a role.';
    if (setup.roleId === 'custom') {
      const c = validateCustomRole(setup.customRole);
      if (c) e.customRole = c;
    }
    if (!setup.level) e.level = 'Choose an experience level.';
    if (!setup.duration) e.duration = 'Choose how long you want to practise.';
    setErrors(e);
    if (Object.keys(e).length > 0) {
      setFocusTick((n) => n + 1);
      return;
    }
    if (setup.roleId === 'custom') updateSetup({ customRole: setup.customRole.trim() });
    onDone();
  }

  const problems: FieldProblem[] = [
    ...(errors.role ? [{ fieldId: 'setup-role', message: errors.role }] : []),
    ...(errors.customRole ? [{ fieldId: 'setup-custom-role', message: errors.customRole }] : []),
    ...(errors.level ? [{ fieldId: 'setup-level', message: errors.level }] : []),
    ...(errors.duration ? [{ fieldId: 'setup-duration', message: errors.duration }] : []),
  ];

  const enabled = app.config?.modes ?? { role: true, jd: false, company_role: false };

  return (
    <div className={s.panel}>
      <StepHeading title="Set up your interview" lead="Choose what you want to practise." />
      <form className={s.form} onSubmit={submit} noValidate aria-label="Interview set-up">
        <ErrorSummary ref={summaryRef} problems={problems} />
        <RadioCardGroup<Mode>
          legend="Interview type"
          name="mode"
          columns={3}
          value={setup.mode}
          onChange={() => updateSetup({ mode: 'role' })}
          options={[
            { value: 'role', label: 'Role and level', description: 'Pick a role, a level and a duration.', disabled: !enabled.role },
            { value: 'jd', label: 'JD interview', description: 'Practise against a job description.', disabled: true, badge: NOT_AVAILABLE },
            { value: 'company_role', label: 'Company + role', description: 'Practise for a specific company.', disabled: true, badge: NOT_AVAILABLE },
          ]}
        />
        {rolesError ? (
          <Card><ErrorState title="We couldn't load the roles" message={rolesError} onRetry={loadRoles} headingLevel={2} /></Card>
        ) : roles === null ? (
          <div aria-busy="true"><Skeleton height={44} /></div>
        ) : (
          <>
            <div id="setup-role-wrap">
              <SelectField
                id="setup-role"
                label="Role"
                required
                value={setup.roleId}
                onChange={(v) => updateSetup({ roleId: v, roleLabel: roles.find((r) => r.id === v)?.label ?? '' })}
                options={[...roles.map((r) => ({ value: r.id, label: r.label })), { value: 'custom', label: 'Custom role' }]}
                error={errors.role}
              />
            </div>
            {setup.roleId === 'custom' ? (
              <TextField
                id="setup-custom-role"
                label="Your role"
                required
                hint="For example: Pastry chef. We trim extra spaces."
                value={setup.customRole}
                onChange={(v) => updateSetup({ customRole: v })}
                error={errors.customRole}
                maxLength={LIMITS.customRoleMax + 20}
              />
            ) : null}
          </>
        )}
        <div id="setup-level" tabIndex={-1}>
          <RadioCardGroup<LevelId>
            legend="Experience level"
            name="level"
            required
            columns={3}
            options={LEVELS.map((l) => ({ value: l.id, label: l.label, description: l.range }))}
            value={setup.level}
            onChange={(v) => updateSetup({ level: v })}
            error={errors.level}
          />
        </div>
        <div id="setup-duration" tabIndex={-1}>
          <RadioCardGroup<15 | 30 | 45>
            legend="Duration"
            name="duration"
            required
            columns={3}
            options={([15, 30, 45] as const).map((d) => ({ value: d, label: `${d} minutes` }))}
            value={setup.duration}
            onChange={(v) => updateSetup({ duration: v })}
            error={errors.duration}
          />
        </div>
        <div className={s.actions}>
          <Button variant="ghost" onClick={onBack}><ArrowLeftIcon size={18} /> Back</Button>
          <Button type="submit" large>Review <ArrowRightIcon size={20} /></Button>
        </div>
      </form>
    </div>
  );
}
