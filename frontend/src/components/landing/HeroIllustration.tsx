import s from './landing.module.css';

/**
 * Hand-authored illustration of the three interviewer states (Listening, Thinking, Speaking).
 * An illustration only: it does not depict a working feature of this build.
 */
export function HeroIllustration() {
  return (
    <figure className={s.figure}>
      <svg viewBox="0 0 520 360" role="img" aria-labelledby="hero-title hero-desc" className={s.heroSvg}>
        <title id="hero-title">Illustration: the three interviewer states</title>
        <desc id="hero-desc">
          Three panels labelled Listening, Thinking and Speaking, each with a simple animated-style
          graphic: sound bars, three dots, and an outgoing sound wave.
        </desc>
        <rect x="8" y="8" width="504" height="344" rx="24" fill="var(--color-surface)" stroke="var(--color-border)" />
        {/* Listening */}
        <g transform="translate(36 40)">
          <rect width="136" height="220" rx="16" fill="var(--color-surface-success)" />
          <circle cx="68" cy="58" r="30" fill="none" stroke="var(--color-state-listening)" strokeWidth="3" />
          <rect x="60" y="38" width="16" height="30" rx="8" fill="var(--color-state-listening)" />
          <path d="M50 66a18 18 0 0036 0M68 84v8" stroke="var(--color-state-listening)" strokeWidth="3" fill="none" strokeLinecap="round" />
          <g fill="var(--color-state-listening)">
            {[18, 34, 52, 30, 44, 22, 38].map((h, i) => (
              <rect key={i} className={s.bar} style={{ animationDelay: `${i * 90}ms` }} x={22 + i * 14} y={170 - h} width="8" height={h} rx="4" />
            ))}
          </g>
        </g>
        {/* Thinking */}
        <g transform="translate(192 40)">
          <rect width="136" height="220" rx="16" fill="var(--color-surface-warning)" />
          <circle cx="68" cy="58" r="30" fill="none" stroke="var(--color-state-thinking)" strokeWidth="3" />
          <path d="M54 52h28M54 62h18" stroke="var(--color-state-thinking)" strokeWidth="3" strokeLinecap="round" />
          <g fill="var(--color-state-thinking)">
            {[0, 1, 2].map((i) => (
              <circle key={i} className={s.dot} style={{ animationDelay: `${i * 160}ms` }} cx={44 + i * 24} cy="150" r="9" />
            ))}
          </g>
        </g>
        {/* Speaking */}
        <g transform="translate(348 40)">
          <rect width="136" height="220" rx="16" fill="var(--color-surface-info)" />
          <circle cx="68" cy="58" r="30" fill="none" stroke="var(--color-state-speaking)" strokeWidth="3" />
          <path d="M52 56h32M56 66h24" stroke="var(--color-state-speaking)" strokeWidth="3" strokeLinecap="round" />
          <g fill="none" stroke="var(--color-state-speaking)" strokeWidth="4" strokeLinecap="round">
            <path className={s.wave} d="M40 150q14-22 28 0t28 0" />
            <path className={s.wave} style={{ animationDelay: '200ms' }} d="M40 176q14-22 28 0t28 0" />
          </g>
        </g>
        {/* labels */}
        <g fontFamily="var(--font-heading)" fontWeight="700" fontSize="18" fill="var(--color-text-heading)" textAnchor="middle">
          <text x="104" y="298">Listening</text>
          <text x="260" y="298">Thinking</text>
          <text x="416" y="298">Speaking</text>
        </g>
        <text x="260" y="330" textAnchor="middle" fontSize="13" fill="var(--color-text-muted)" fontFamily="var(--font-body)">
          Illustration only
        </text>
      </svg>
      <figcaption className={s.caption}>
        Illustration of the three interviewer states: Listening, Thinking and Speaking. Live voice
        interviews are not available in this build.
      </figcaption>
    </figure>
  );
}
