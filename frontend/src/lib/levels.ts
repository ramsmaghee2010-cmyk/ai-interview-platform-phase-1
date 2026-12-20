import type { LevelId } from '@/lib/api/types';

/** UI copy for the five levels (ROL-02). Mirrors backend content/levels.py. */
export const LEVELS: { id: LevelId; label: string; range: string }[] = [
  { id: 'student_intern', label: 'Student / Intern', range: 'Still studying or interning' },
  { id: 'fresher', label: 'Fresher', range: '0–1 years' },
  { id: 'junior', label: 'Junior', range: '1–3 years' },
  { id: 'mid', label: 'Mid', range: '3–6 years' },
  { id: 'senior', label: 'Senior', range: '6+ years' },
];

export function levelLabel(id: string): string {
  return LEVELS.find((l) => l.id === id)?.label ?? id;
}
