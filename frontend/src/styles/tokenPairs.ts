/**
 * Every declared text/background token pair. The contrast test (WCAG AA) checks each pair
 * against tokens.css, and fails if a text token is declared but missing from this list.
 * min: 4.5 for text, 3 for large text and non-text UI (borders, focus rings, state colours).
 */
export interface TokenPair {
  fg: string;
  bg: string;
  min: number;
  use: string;
}

export const TOKEN_PAIRS: TokenPair[] = [
  { fg: '--color-text', bg: '--color-bg', min: 4.5, use: 'body on page' },
  { fg: '--color-text', bg: '--color-surface', min: 4.5, use: 'body on card' },
  { fg: '--color-text', bg: '--color-surface-sunken', min: 4.5, use: 'body on sunken' },
  { fg: '--color-text-muted', bg: '--color-bg', min: 4.5, use: 'secondary on page' },
  { fg: '--color-text-muted', bg: '--color-surface', min: 4.5, use: 'secondary on card' },
  { fg: '--color-text-muted', bg: '--color-surface-sunken', min: 4.5, use: 'secondary on sunken' },
  { fg: '--color-text-heading', bg: '--color-bg', min: 4.5, use: 'heading on page' },
  { fg: '--color-text-heading', bg: '--color-surface', min: 4.5, use: 'heading on card' },
  { fg: '--color-text-heading', bg: '--color-surface-sunken', min: 4.5, use: 'heading on sunken' },
  { fg: '--color-text-on-accent', bg: '--color-accent', min: 4.5, use: 'primary button' },
  { fg: '--color-text-on-accent', bg: '--color-accent-strong', min: 4.5, use: 'primary button hover' },
  { fg: '--color-text-on-accent', bg: '--color-danger', min: 4.5, use: 'danger button' },
  { fg: '--color-text-on-accent', bg: '--color-surface-inverse', min: 4.5, use: 'inverse surface' },
  { fg: '--color-text-link', bg: '--color-bg', min: 4.5, use: 'link on page' },
  { fg: '--color-text-link', bg: '--color-surface', min: 4.5, use: 'link on card' },
  { fg: '--color-text-success', bg: '--color-surface', min: 4.5, use: 'success text' },
  { fg: '--color-text-success', bg: '--color-surface-success', min: 4.5, use: 'success chip/banner' },
  { fg: '--color-text-warning', bg: '--color-surface', min: 4.5, use: 'warning text' },
  { fg: '--color-text-warning', bg: '--color-surface-warning', min: 4.5, use: 'warning chip/banner' },
  { fg: '--color-text-danger', bg: '--color-surface', min: 4.5, use: 'error text' },
  { fg: '--color-text-danger', bg: '--color-surface-danger', min: 4.5, use: 'error banner' },
  { fg: '--color-text-info', bg: '--color-surface', min: 4.5, use: 'info text' },
  { fg: '--color-text-info', bg: '--color-surface-info', min: 4.5, use: 'info chip/banner' },
  { fg: '--color-text', bg: '--color-surface-success', min: 4.5, use: 'body in success surface' },
  { fg: '--color-text', bg: '--color-surface-warning', min: 4.5, use: 'body in warning surface' },
  { fg: '--color-text', bg: '--color-surface-danger', min: 4.5, use: 'body in danger surface' },
  { fg: '--color-text', bg: '--color-surface-info', min: 4.5, use: 'body in info surface' },
  // non-text UI (3:1)
  { fg: '--color-border-control', bg: '--color-surface', min: 3, use: 'control border' },
  { fg: '--color-focus', bg: '--color-surface', min: 3, use: 'focus ring on card' },
  { fg: '--color-focus', bg: '--color-bg', min: 3, use: 'focus ring on page' },
  { fg: '--color-state-listening', bg: '--color-surface', min: 3, use: 'Listening state' },
  { fg: '--color-state-thinking', bg: '--color-surface', min: 3, use: 'Thinking state' },
  { fg: '--color-state-speaking', bg: '--color-surface', min: 3, use: 'Speaking state' },
  { fg: '--color-accent', bg: '--color-surface', min: 3, use: 'accent graphics' },
];
