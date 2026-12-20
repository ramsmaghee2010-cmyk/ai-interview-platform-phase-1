import type { CandidateType, LevelId } from '@/lib/api/types';

export interface SessionRef {
  id: string;
  token: string;
}

export interface ProfileDraft {
  name: string;
  candidateType: CandidateType | '';
  years: string;
  targetRoles: string[];
  keySkills: string[];
  /** Only set when the candidate chose a level at the Profile step (boundary years). */
  selectedLevel: LevelId | '';
}

export interface SetupDraft {
  mode: 'role';
  roleId: string;
  /** Display label of the chosen catalogue role (custom roles use customRole). */
  roleLabel: string;
  customRole: string;
  level: LevelId | '';
  duration: 15 | 30 | 45 | '';
}

export interface Draft {
  profile: ProfileDraft;
  setup: SetupDraft;
}

export const EMPTY_DRAFT: Draft = {
  profile: {
    name: '',
    candidateType: '',
    years: '',
    targetRoles: [],
    keySkills: [],
    selectedLevel: '',
  },
  setup: { mode: 'role', roleId: '', roleLabel: '', customRole: '', level: '', duration: '' },
};
