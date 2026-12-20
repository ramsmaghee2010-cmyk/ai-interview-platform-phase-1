/** S8-05 / UX-05: WCAG AA over every declared text and background token pair. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOKEN_PAIRS } from '@/styles/tokenPairs';

const css = readFileSync(join(process.cwd(), 'src/styles/tokens.css'), 'utf8');
const decl = new Map<string, string>();
for (const m of css.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/gi)) {
  if (!decl.has(m[1]!)) decl.set(m[1]!, m[2]!.trim());
}

function resolve(token: string, depth = 0): string {
  const v = decl.get(token);
  if (!v) throw new Error(`undeclared token ${token}`);
  const ref = v.match(/^var\((--[a-z0-9-]+)\)$/i);
  if (ref) {
    if (depth > 5) throw new Error('token cycle');
    return resolve(ref[1]!, depth + 1);
  }
  return v;
}

function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function ratio(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1! + 0.05) / (l2! + 0.05);
}

describe('token contrast (WCAG AA)', () => {
  it('ratio helper matches known values', () => {
    expect(ratio('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(ratio('#777777', '#ffffff')).toBeCloseTo(4.48, 1);
  });

  for (const p of TOKEN_PAIRS) {
    it(`${p.fg} on ${p.bg} (${p.use}) >= ${p.min}`, () => {
      const fg = resolve(p.fg);
      const bg = resolve(p.bg);
      expect(fg).toMatch(/^#[0-9a-f]{3,6}$/i);
      expect(bg).toMatch(/^#[0-9a-f]{3,6}$/i);
      expect(ratio(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(p.min);
    });
  }

  it('every declared text token is covered by at least one pair', () => {
    const covered = new Set(TOKEN_PAIRS.map((p) => p.fg));
    const textTokens = [...decl.keys()].filter((k) => k.startsWith('--color-text'));
    expect(textTokens.filter((t) => !covered.has(t))).toEqual([]);
  });

  it('every pair references declared tokens', () => {
    for (const p of TOKEN_PAIRS) {
      expect(decl.has(p.fg), p.fg).toBe(true);
      expect(decl.has(p.bg), p.bg).toBe(true);
    }
  });

  it('motion durations are 200 ms or less', () => {
    for (const [k, v] of decl) if (k.startsWith('--motion-')) expect(parseInt(v, 10)).toBeLessThanOrEqual(200);
  });
});
