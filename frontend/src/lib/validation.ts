/** Client-side validation. Mirrors the server rules for fast feedback; the server is authoritative. */
import { LIMITS } from '@/lib/config';

/** Exact decimal, at most one decimal place, plain notation only (no exponents). */
export function parseYears(raw: string): { ok: true; value: string } | { ok: false; message: string } {
  const text = raw.trim();
  if (text === '') return { ok: false, message: 'Enter your years of experience.' };
  if (!/^\d+(\.\d)?$/.test(text)) {
    return /^\d+\.\d{2,}$/.test(text)
      ? { ok: false, message: 'Use at most one decimal place, for example 2.5.' }
      : { ok: false, message: 'Enter years as a number, for example 2 or 2.5.' };
  }
  const n = Number(text);
  if (n < LIMITS.yearsMin || n > LIMITS.yearsMax) {
    return {
      ok: false,
      message: `Years must be between ${LIMITS.yearsMin} and ${LIMITS.yearsMax}.`,
    };
  }
  return { ok: true, value: text };
}

export function validateName(raw: string): string | null {
  const t = raw.trim();
  if (!t) return "Enter your name. It's only used to personalise this practice session.";
  if (t.length > LIMITS.nameMax) return `Name must be ${LIMITS.nameMax} characters or fewer.`;
  return null;
}

export function validateChips(
  items: string[],
  label: string,
  max: number,
): string | null {
  if (items.length === 0) return `Add at least one ${label}.`;
  if (items.length > max) return `Add at most ${max} ${label}s.`;
  return null;
}

export function validateCustomRole(raw: string): string | null {
  const t = raw.trim();
  if (!t) return 'Enter the role you want to practise for.';
  if (t.length > LIMITS.customRoleMax) {
    return `Role must be ${LIMITS.customRoleMax} characters or fewer.`;
  }
  return null;
}
