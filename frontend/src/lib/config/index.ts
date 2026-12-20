/** Frontend config. The ONLY env variable is NEXT_PUBLIC_API_BASE_URL. Never put a secret here. */

export const BRAND_NAME = 'AI Interview Platform'; // working title (OQ-10, brand name OPEN)

/** One constant so the development-build notice can be removed later (S9-12 / CMP-06). */
export const DEV_BUILD_NOTICE =
  'This is a development build. Live voice interviews and reports are not available yet.';

export const AI_DISCLOSURE =
  'You are talking to an AI interviewer built for practice. It is not used for hiring decisions.';

export const API_BASE_URL: string = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8000'
).replace(/\/+$/, '');

export const API_PREFIX = '/api/v1';
export const REQUEST_TIMEOUT_MS = 10_000;

/** DD-10 dev defaults. Mirror of backend app/constants.py; the server is authoritative. */
export const LIMITS = {
  nameMax: 80,
  targetRolesMax: 5,
  targetRoleLenMax: 60,
  keySkillsMax: 15,
  keySkillLenMax: 40,
  customRoleMax: 80,
  yearsMin: 0,
  yearsMax: 50,
} as const;
