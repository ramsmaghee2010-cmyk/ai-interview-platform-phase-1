import type { SessionOut } from '@/lib/api/types';
import type { Draft } from '@/state/types';

export const STEP_IDS = ['profile', 'consent', 'audio', 'setup', 'review', 'done'] as const;
export type StepId = (typeof STEP_IDS)[number];

export const STEP_LABELS: Record<StepId, string> = {
  profile: 'Profile',
  consent: 'Consent',
  audio: 'Audio check',
  setup: 'Interview set-up',
  review: 'Review',
  done: 'Set-up confirmed',
};

/** The five visible wizard steps (the sixth is the confirmed state). */
export const WIZARD_STEPS: StepId[] = ['profile', 'consent', 'audio', 'setup', 'review'];

/** Validated ?step= value; anything unknown falls back to the first step. */
export function parseStep(raw: string | null): StepId {
  return (STEP_IDS as readonly string[]).includes(raw ?? '') ? (raw as StepId) : 'profile';
}

export function setupComplete(d: Draft['setup']): boolean {
  const roleOk = d.roleId !== '' && (d.roleId !== 'custom' || d.customRole.trim() !== '');
  return d.mode === 'role' && roleOk && d.level !== '' && d.duration !== '';
}

export interface Progress {
  profile: boolean;
  consent: boolean;
  audio: boolean;
  setup: boolean;
  confirmed: boolean;
}

export function progressOf(server: SessionOut | null, draft: Draft): Progress {
  return {
    profile: server?.profile != null,
    consent: server?.consent.status === 'accepted',
    audio: server?.audio_check?.passed === true,
    setup: setupComplete(draft.setup),
    confirmed: server?.latest_interview_id != null,
  };
}

/**
 * Gate: where the requested step actually resolves to. Consent comes before the audio check, and
 * nothing at or after the audio check is reachable until consent is accepted (FND-A3). This runs
 * before any microphone code mounts, so a jump ahead can never open the microphone.
 */
export function resolveStep(requested: StepId, p: Progress): StepId {
  const idx = STEP_IDS.indexOf(requested);
  const audio = STEP_IDS.indexOf('audio');
  if (idx >= audio && !p.consent) return 'consent';
  if (idx >= STEP_IDS.indexOf('consent') && !p.profile) return 'profile';
  if (idx >= audio + 1 && !p.audio) return 'audio';
  if (idx >= STEP_IDS.indexOf('review') && !p.setup) return 'setup';
  if (requested === 'done' && !p.confirmed) return 'review';
  return requested;
}

export function stepHref(step: StepId): string {
  return `/setup?step=${step}`;
}
