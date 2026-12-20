'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { sleep, useAsyncResource } from '@/lib/useAsyncResource';
import { ArrowRightIcon, Banner, Button, ChipInput, NumberField, RadioCardGroup, Spinner, TextField } from '@/components/ui';
import { api, ApiError } from '@/lib/api/client';
import type { CandidateType, LevelId } from '@/lib/api/types';
import { LIMITS } from '@/lib/config';
import { LEVELS, levelLabel } from '@/lib/levels';
import { parseYears, validateChips, validateName } from '@/lib/validation';
import { useApp } from '@/state/AppProvider';
import { ErrorSummary, StepHeading, type FieldProblem } from './shared';
import s from './setup.module.css';

type Errors = Partial<Record<'name' | 'candidateType' | 'years' | 'targetRoles' | 'keySkills', string>>;

const FIELD_IDS: Record<keyof Errors, string> = {
  name: 'profile-name',
  candidateType: 'profile-type-group',
  years: 'profile-years',
  targetRoles: 'profile-roles',
  keySkills: 'profile-skills',
};

const SERVER_FIELD: Record<string, keyof Errors> = {
  name: 'name',
  candidate_type: 'candidateType',
  years_experience: 'years',
  target_roles: 'targetRoles',
  key_skills: 'keySkills',
};

const TYPES: { value: CandidateType; label: string; description: string }[] = [
  { value: 'student', label: 'Student', description: 'Currently studying' },
  { value: 'fresher', label: 'Fresher', description: 'Early in your career' },
  { value: 'experienced', label: 'Experienced', description: 'Working professional' },
];

export function ProfileStep({ onDone }: { onDone: () => void }) {
  const app = useApp();
  const { profile } = app.draft;
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [focusSummary, setFocusSummary] = useState(0);
  const { updateProfile } = app;
  const session = app.session;

  // Level-boundary rule (DR-13): ask the server which bands fit these years (debounced).
  const parsedYears = parseYears(profile.years);
  const suggestKey = parsedYears.ok && session ? `levels:${session.id}:${parsedYears.value}` : null;
  const suggestion = useAsyncResource(
    async (signal) => {
      await sleep(250, signal);
      return api.getLevelSuggestion(
        (session as { id: string }).id,
        (session as { token: string }).token,
        (parsedYears as { value: string }).value,
      );
    },
    suggestKey,
    'We could not check which levels fit.',
  );
  const suggestionData = suggestion.data;
  const mustChoose = suggestionData?.must_choose === true;
  // Only a choice that is still one of the two boundary bands counts.
  const effectiveLevel: LevelId | '' =
    mustChoose && suggestionData?.bands.includes(profile.selectedLevel as LevelId)
      ? (profile.selectedLevel as LevelId)
      : '';

  useEffect(() => {
    if (focusSummary > 0) summaryRef.current?.focus();
  }, [focusSummary]);

  const continueDisabled = suggestion.loading || suggestion.error !== null || (mustChoose && effectiveLevel === '');

  const validate = useCallback((): Errors => {
    const e: Errors = {};
    const n = validateName(profile.name);
    if (n) e.name = n;
    if (!profile.candidateType) e.candidateType = 'Choose the option that best describes you.';
    const y = parseYears(profile.years);
    if (!y.ok) e.years = y.message;
    const r = validateChips(profile.targetRoles, 'target role', LIMITS.targetRolesMax);
    if (r) e.targetRoles = r;
    const k = validateChips(profile.keySkills, 'skill', LIMITS.keySkillsMax);
    if (k) e.keySkills = k;
    return e;
  }, [profile]);

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setFormError(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) {
      setFocusSummary((n) => n + 1);
      return;
    }
    const years = parseYears(profile.years);
    if (!years.ok || profile.candidateType === '') return;
    setSubmitting(true);
    try {
      await app.saveProfile({
        name: profile.name,
        candidate_type: profile.candidateType,
        years_experience: Number(years.value),
        target_roles: profile.targetRoles,
        key_skills: profile.keySkills,
        ...(effectiveLevel ? { selected_level: effectiveLevel } : {}),
      });
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.field && SERVER_FIELD[err.field]) {
        setErrors({ [SERVER_FIELD[err.field] as keyof Errors]: err.message });
        setFocusSummary((n) => n + 1);
      } else {
        setFormError(err instanceof ApiError ? err.message : 'We could not save your profile.');
      }
      setSubmitting(false);
    }
  }

  const problems: FieldProblem[] = (Object.keys(errors) as (keyof Errors)[])
    .filter((k) => errors[k])
    .map((k) => ({ fieldId: FIELD_IDS[k], message: errors[k] as string }));

  return (
    <div className={s.panel}>
      <StepHeading
        title="Tell us about you"
        lead="This helps tailor your practice. Fields marked * are required."
      />
      <form className={s.form} onSubmit={submit} noValidate aria-label="Candidate profile">
        <ErrorSummary ref={summaryRef} problems={problems} />
        {formError ? <Banner tone="error">{formError}</Banner> : null}
        <TextField
          id="profile-name"
          label="Name"
          required
          value={profile.name}
          onChange={(v) => updateProfile({ name: v })}
          error={errors.name}
          autoComplete="name"
          maxLength={LIMITS.nameMax + 20}
        />
        <div id="profile-type-group" tabIndex={-1}>
          <RadioCardGroup<CandidateType>
            legend="I am a…"
            name="candidate_type"
            required
            columns={3}
            options={TYPES}
            value={profile.candidateType}
            onChange={(v) => updateProfile({ candidateType: v })}
            error={errors.candidateType}
          />
        </div>
        <NumberField
          id="profile-years"
          label="Years of experience"
          required
          hint="Use a number such as 0, 2 or 3.5. One decimal place at most."
          value={profile.years}
          // a new value clears any earlier boundary choice: nothing is ever preselected
          onChange={(v) => updateProfile(v === profile.years ? { years: v } : { years: v, selectedLevel: '' })}
          error={errors.years}
        />
        {suggestion.loading ? (
          <p className={s.statusRow} role="status"><Spinner size={18} label="Checking levels" /> Checking which levels fit…</p>
        ) : null}
        {suggestion.error ? (
          <Banner
            tone="warning"
            title="We couldn't check which levels fit"
            actions={<Button variant="secondary" onClick={suggestion.retry}>Try again</Button>}
          >
            {suggestion.error}
          </Banner>
        ) : null}
        {suggestionData && !suggestionData.must_choose ? (
          <Banner tone="info" role="status">
            Fits your years: {suggestionData.bands.map(levelLabel).join(', ')}. You will choose your
            level in the set-up step; any level is always available.
          </Banner>
        ) : null}
        {suggestionData && mustChoose ? (
          <RadioCardGroup<LevelId>
            legend="Which level fits you best?"
            name="selected_level"
            required
            hint={`${suggestionData.years} years sits on the line between two levels. Please choose one; neither is preselected.`}
            options={suggestionData.bands.map((b) => ({
              value: b,
              label: levelLabel(b),
              description: LEVELS.find((l) => l.id === b)?.range,
            }))}
            value={effectiveLevel}
            onChange={(v) => updateProfile({ selectedLevel: v })}
          />
        ) : null}
        <ChipInput
          id="profile-roles"
          label="Target roles"
          required
          addLabel="Add target role"
          hint="Press Enter to add each role. Up to 5."
          values={profile.targetRoles}
          onChange={(v) => updateProfile({ targetRoles: v })}
          max={LIMITS.targetRolesMax}
          maxLen={LIMITS.targetRoleLenMax}
          error={errors.targetRoles}
        />
        <ChipInput
          id="profile-skills"
          label="Key skills"
          required
          addLabel="Add skill"
          hint="Press Enter to add each skill. Up to 15."
          values={profile.keySkills}
          onChange={(v) => updateProfile({ keySkills: v })}
          max={LIMITS.keySkillsMax}
          maxLen={LIMITS.keySkillLenMax}
          error={errors.keySkills}
        />
        <div className={s.actions}>
          <span />
          <Button type="submit" loading={submitting} disabled={continueDisabled} large>
            Continue <ArrowRightIcon size={20} />
          </Button>
        </div>
      </form>
    </div>
  );
}
