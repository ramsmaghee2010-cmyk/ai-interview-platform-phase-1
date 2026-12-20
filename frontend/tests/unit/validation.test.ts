/** Form validation (S0-02) and audio helpers (S0-03). */
import { describe, expect, it } from 'vitest';
import { classifyMicError, meterValue, rmsLevel } from '@/lib/audio/audioCheck';
import { parseYears, validateChips, validateCustomRole, validateName } from '@/lib/validation';
import { progressOf, resolveStep, setupComplete, parseStep } from '@/components/setup/steps';
import { EMPTY_DRAFT } from '@/state/types';
import type { ConsentState, ProfileOut, SessionOut } from '@/lib/api/types';

describe('parseYears', () => {
  it.each(['0', '0.5', '1', '1.0', '2.5', '50'])('accepts %s', (v) => expect(parseYears(v)).toEqual({ ok: true, value: v }));
  it.each(['', ' ', 'abc', '1.25', '-1', '51', '1e1', '1,5', 'NaN'])('rejects %j', (v) => expect(parseYears(v).ok).toBe(false));
  it('explains the decimal rule', () => {
    const r = parseYears('2.55');
    expect(r.ok === false && r.message).toMatch(/one decimal place/);
  });
});

describe('other validators', () => {
  it('name', () => {
    expect(validateName('  ')).toMatch(/Enter your name/);
    expect(validateName('x'.repeat(81))).toMatch(/80/);
    expect(validateName('Asha Example')).toBeNull();
  });
  it('chips', () => {
    expect(validateChips([], 'skill', 15)).toMatch(/at least one skill/);
    expect(validateChips(['a'], 'skill', 15)).toBeNull();
    expect(validateChips(Array(6).fill('x'), 'target role', 5)).toMatch(/at most 5/);
  });
  it('custom role is trimmed and rejected when empty', () => {
    expect(validateCustomRole('   ')).toBeTruthy();
    expect(validateCustomRole('  Pastry Chef ')).toBeNull();
  });
});

describe('audio helpers', () => {
  it('classifies microphone errors', () => {
    expect(classifyMicError(new DOMException('x', 'NotAllowedError'))).toBe('denied');
    expect(classifyMicError(new DOMException('x', 'NotFoundError'))).toBe('no-device');
    expect(classifyMicError(new DOMException('x', 'OverconstrainedError'))).toBe('no-device');
    expect(classifyMicError(new Error('boom'))).toBe('error');
  });
  it('rms and meter', () => {
    expect(rmsLevel(new Float32Array(0))).toBe(0);
    expect(rmsLevel(new Float32Array([0, 0, 0]))).toBe(0);
    expect(rmsLevel(new Float32Array([0.5, -0.5]))).toBeCloseTo(0.5);
    expect(meterValue(0)).toBe(0);
    expect(meterValue(1)).toBe(1);
  });
});

function server(over: Partial<SessionOut>): SessionOut {
  return {
    session_id: 's', created_at: '', expires_at: null, profile: null,
    consent: { status: 'not_asked', notice_version: null, decided_at: null, interview_allowed: false },
    audio_check: null, latest_interview_id: null, ...over,
  };
}

describe('step gating (FND-A3: consent before audio)', () => {
  const profile: ProfileOut = { name: 'A', candidate_type: 'fresher', years_experience: 1, target_roles: ['x'], key_skills: ['y'], selected_level: null, updated_at: '' };
  const accepted: ConsentState = { status: 'accepted', notice_version: 'v', decided_at: '', interview_allowed: true };

  it('parseStep falls back to profile', () => {
    expect(parseStep(null)).toBe('profile');
    expect(parseStep('nope')).toBe('profile');
    expect(parseStep('audio')).toBe('audio');
  });
  it('audio and later steps resolve to consent until consent is accepted', () => {
    const p = progressOf(server({ profile }), EMPTY_DRAFT);
    for (const s of ['audio', 'setup', 'review', 'done'] as const) expect(resolveStep(s, p)).toBe('consent');
  });
  it('declined consent keeps everything blocked', () => {
    const p = progressOf(server({ profile, consent: { ...accepted, status: 'declined', interview_allowed: false } }), EMPTY_DRAFT);
    expect(resolveStep('audio', p)).toBe('consent');
  });
  it('consent needs a profile', () => {
    expect(resolveStep('consent', progressOf(server({}), EMPTY_DRAFT))).toBe('profile');
  });
  it('after consent the audio check gates set-up', () => {
    const p = progressOf(server({ profile, consent: accepted }), EMPTY_DRAFT);
    expect(resolveStep('audio', p)).toBe('audio');
    expect(resolveStep('setup', p)).toBe('audio');
  });
  it('set-up must be complete before review; done needs an interview', () => {
    const audio = { permission_granted: true, input_level_detected: true, speaker_test_played: true, passed: true, checked_at: '' };
    const base = server({ profile, consent: accepted, audio_check: audio });
    expect(resolveStep('review', progressOf(base, EMPTY_DRAFT))).toBe('setup');
    const draft = structuredClone(EMPTY_DRAFT);
    draft.setup = { ...draft.setup, roleId: 'data_analyst', roleLabel: 'Data Analyst', level: 'junior', duration: 30 };
    expect(setupComplete(draft.setup)).toBe(true);
    expect(resolveStep('review', progressOf(base, draft))).toBe('review');
    expect(resolveStep('done', progressOf(base, draft))).toBe('review');
    expect(resolveStep('done', progressOf({ ...base, latest_interview_id: 'i' }, draft))).toBe('done');
  });
  it('a custom role needs text', () => {
    const d = structuredClone(EMPTY_DRAFT);
    d.setup = { ...d.setup, roleId: 'custom', customRole: '  ', level: 'mid', duration: 15 };
    expect(setupComplete(d.setup)).toBe(false);
  });
});
