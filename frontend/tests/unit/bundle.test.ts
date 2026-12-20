/** S7-07 / TRU-A6: after `next build`, nothing key-like or secret may be in out/. SKIPPED if out/ is absent. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const out = join(process.cwd(), 'out');

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(js|css|html|txt|json|map)$/.test(name)) yield p;
  }
}

describe.skipIf(!existsSync(out))('static export bundle secret scan', () => {
  const KEY_LIKE = [
    /sk-[A-Za-z0-9_-]{20,}/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /xox[baprs]-[A-Za-z0-9-]{10,}/,
    /gh[pousr]_[A-Za-z0-9]{30,}/, /AIza[0-9A-Za-z_-]{35}/, /eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/,
  ];
  const SECRET_VALUES = [
    'e2e-only-secret-not-a-real-secret', 'dev-only-placeholder-secret-not-for-use', 'test-only-secret-value-unit-tests',
    ...(process.env.SESSION_SECRET ? [process.env.SESSION_SECRET] : []),
  ];
  const list = [...(existsSync(out) ? files(out) : [])];

  it('has built files to scan', () => expect(list.length).toBeGreaterThan(5));
  it('contains no key-like patterns', () => {
    for (const f of list) {
      const text = readFileSync(f, 'utf8');
      for (const re of KEY_LIKE) expect(re.test(text), `${f} matches ${re}`).toBe(false);
    }
  });
  it('contains no SESSION_SECRET value or secret-named variables', () => {
    for (const f of list) {
      const text = readFileSync(f, 'utf8');
      for (const v of SECRET_VALUES) expect(text.includes(v), `${f} contains a secret value`).toBe(false);
      for (const name of ['SESSION_SECRET', 'STT_API_KEY', 'TTS_API_KEY', 'LLM_API_KEY']) {
        expect(text.includes(name), `${f} mentions ${name}`).toBe(false);
      }
    }
  });
});
