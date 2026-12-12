import type { Expect } from '@pagewise/core'

export const EXPECT_TEXT: Record<Expect, string> = { page: 'Page', ticket: 'Ticket', quiet: 'Stay quiet' }

/** The expectation as a word with its key square, never colour alone. */
export function Expectation({ expect }: { expect: Expect }) {
  return (
    <span className={`expect expect-${expect}`}>
      <span className="expect-key" aria-hidden="true" />
      {EXPECT_TEXT[expect]}
    </span>
  )
}

/** Three stumps and a bail: the mark of something that fell over. */
export function Logo() {
  return (
    <svg className="logo" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect x="5" y="9" width="3" height="16" rx="0.5" fill="currentColor" />
      <rect x="12.5" y="9" width="3" height="16" rx="0.5" fill="currentColor" />
      <rect x="20" y="9" width="3" height="16" rx="0.5" fill="currentColor" />
      <rect x="4" y="5" width="9" height="2.5" rx="1" fill="currentColor" />
      <rect x="16" y="2.5" width="9" height="2.5" rx="1" fill="var(--red-on-cover)" transform="rotate(-14 20.5 3.75)" />
    </svg>
  )
}
