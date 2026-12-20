/** Level-boundary UI (S0-02 / DR-13 working reading): both levels shown, none preselected, Continue disabled. */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppContextValue } from '@/state/AppProvider';
import { EMPTY_DRAFT } from '@/state/types';

const suggestion = vi.fn();
vi.mock('@/lib/api/client', async (orig) => {
  const mod = await orig<typeof import('@/lib/api/client')>();
  return { ...mod, api: { ...mod.api, getLevelSuggestion: (...a: unknown[]) => suggestion(...a) } };
});

let app: AppContextValue;
vi.mock('@/state/AppProvider', () => ({ useApp: () => app }));

import { ProfileStep } from '@/components/setup/ProfileStep';

function makeApp(years: string, selectedLevel = ''): AppContextValue {
  const draft = structuredClone(EMPTY_DRAFT);
  draft.profile = { name: 'Asha Example', candidateType: 'fresher', years, targetRoles: ['Data Analyst'], keySkills: ['SQL'], selectedLevel: selectedLevel as '' };
  return {
    draft, session: { id: 'sid', token: 'tok' }, updateProfile: vi.fn(), saveProfile: vi.fn().mockResolvedValue(undefined),
  } as unknown as AppContextValue;
}

const BANDS: Record<string, { bands: string[]; must_choose: boolean }> = {
  '1': { bands: ['fresher', 'junior'], must_choose: true },
  '3': { bands: ['junior', 'mid'], must_choose: true },
  '6': { bands: ['mid', 'senior'], must_choose: true },
  '2': { bands: ['junior'], must_choose: false },
};

beforeEach(() => {
  suggestion.mockReset();
  suggestion.mockImplementation(async (_s: string, _t: string, years: string) => ({ years: Number(years), ...BANDS[years], preselected: null }));
});

describe('ProfileStep level boundary', () => {
  it.each([['1', 'Fresher', 'Junior'], ['3', 'Junior', 'Mid'], ['6', 'Mid', 'Senior']])(
    'at %s years shows %s and %s, neither selected, Continue disabled', async (years, a, b) => {
      app = makeApp(years);
      render(<ProfileStep onDone={() => {}} />);
      const group = await screen.findByRole('group', { name: /Which level fits you best/ });
      const radios = within(group).getAllByRole('radio');
      expect(radios).toHaveLength(2);
      expect(radios[0]).toHaveAccessibleName(new RegExp(`^${a}`));
      expect(radios[1]).toHaveAccessibleName(new RegExp(`^${b}`));
      for (const r of radios) expect(r).not.toBeChecked();
      expect(screen.getByRole('button', { name: /^Continue/ })).toBeDisabled();
    });

  it('choosing a level calls updateProfile and (when selected) enables Continue', async () => {
    app = makeApp('1');
    const { rerender } = render(<ProfileStep onDone={() => {}} />);
    await userEvent.click(await screen.findByText('Junior', { selector: 'span' }));
    expect(app.updateProfile).toHaveBeenCalledWith({ selectedLevel: 'junior' });
    app = makeApp('1', 'junior');
    rerender(<ProfileStep onDone={() => {}} />);
    await vi.waitFor(() => expect(screen.getByRole('button', { name: /^Continue/ })).toBeEnabled());
  });

  it('a non-boundary value shows only a hint, no selection, Continue enabled', async () => {
    app = makeApp('2');
    render(<ProfileStep onDone={() => {}} />);
    expect(await screen.findByText(/Fits your years: Junior/)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /Which level fits you best/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Continue/ })).toBeEnabled();
  });

  it('a stale boundary choice is ignored when years move off the boundary', async () => {
    app = makeApp('2', 'junior');
    const onDone = vi.fn();
    render(<ProfileStep onDone={onDone} />);
    await screen.findByText(/Fits your years/);
    await userEvent.click(screen.getByRole('button', { name: /^Continue/ }));
    await vi.waitFor(() => expect(app.saveProfile).toHaveBeenCalled());
    const body = vi.mocked(app.saveProfile).mock.calls[0]![0];
    expect(body).not.toHaveProperty('selected_level');
    expect(body.years_experience).toBe(2);
  });

  it('shows a retryable warning and blocks Continue when the check fails', async () => {
    suggestion.mockRejectedValueOnce(new (await import('@/lib/api/client')).ApiError({ code: 'NETWORK_ERROR', message: 'offline', status: 0, recoverable: true }));
    app = makeApp('2');
    render(<ProfileStep onDone={() => {}} />);
    expect(await screen.findByText(/couldn.t check which levels fit/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Continue/ })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/Fits your years/)).toBeInTheDocument();
  });

  it('invalid form shows an error summary and does not save', async () => {
    app = makeApp('');
    app.draft.profile.name = '';
    render(<ProfileStep onDone={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /^Continue/ }));
    expect(await screen.findByText(/Please fix these before continuing/)).toBeInTheDocument();
    expect(app.saveProfile).not.toHaveBeenCalled();
  });
});

