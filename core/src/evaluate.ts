// Minute-by-minute evaluation of a policy, the way Prometheus would run it
// with a one-minute evaluation interval.

import type { History } from './history.ts'
import { threshold, type Policy, type Severity } from './policy.ts'

export interface Episode {
  severity: Severity
  /** First firing minute (index into the history). */
  start: number
  /** One past the last firing minute. */
  end: number
  /** Index of the rule that fired first. */
  rule: number
}

export interface Run {
  policy: Policy
  episodes: Episode[]
  /** Per minute: 0 quiet, 1 ticket firing, 2 page firing. */
  state: Uint8Array
}

/** Prefix sums, so any trailing window is two subtractions. */
export class Sums {
  readonly errors: Float64Array
  readonly total: Float64Array
  constructor(h: History) {
    const n = h.total.length
    this.errors = new Float64Array(n + 1)
    this.total = new Float64Array(n + 1)
    for (let i = 0; i < n; i++) {
      this.errors[i + 1] = this.errors[i]! + h.errors[i]!
      this.total[i + 1] = this.total[i]! + h.total[i]!
    }
  }

  /** Errors between minute a (inclusive) and b (exclusive). */
  errorsIn(a: number, b: number): number {
    return this.errors[b]! - this.errors[a]!
  }

  /** Error ratio over the trailing window of w minutes ending at minute i. */
  ratio(i: number, w: number): number {
    const a = Math.max(0, i + 1 - w)
    const t = this.total[i + 1]! - this.total[a]!
    return t > 0 ? (this.errors[i + 1]! - this.errors[a]!) / t : 0
  }
}

/** Error ratio over a trailing window for every minute. */
export function windowRatio(sums: Sums, n: number, w: number): Float64Array {
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) out[i] = sums.ratio(i, w)
  return out
}

export function evaluate(h: History, sums: Sums, policy: Policy, slo: number): Run {
  const n = h.total.length
  const state = new Uint8Array(n)
  // Which rule first lit each minute, per severity, to credit episodes.
  const firstRule = { page: new Int16Array(n).fill(-1), ticket: new Int16Array(n).fill(-1) }
  policy.rules.forEach((rule, ri) => {
    const t = threshold(rule, slo)
    const level = rule.severity === 'page' ? 2 : 1
    const lit = firstRule[rule.severity]
    let held = 0
    for (let i = 0; i < n; i++) {
      const on = sums.ratio(i, rule.long) > t && (rule.short === 0 || sums.ratio(i, rule.short) > t)
      held = on ? held + 1 : 0
      if (held > rule.hold) {
        if (state[i]! < level) state[i] = level
        if (lit[i] === -1) lit[i] = ri
      }
    }
  })

  const episodes: Episode[] = []
  for (const severity of ['page', 'ticket'] as const) {
    const lit = firstRule[severity]
    let open: Episode | null = null
    for (let i = 0; i <= n; i++) {
      const on = i < n && lit[i] !== -1
      if (on && !open) open = { severity, start: i, end: i + 1, rule: lit[i]! }
      else if (on && open) open.end = i + 1
      else if (!on && open) {
        episodes.push(open)
        open = null
      }
    }
  }
  episodes.sort((a, b) => a.start - b.start || (a.severity === 'page' ? -1 : 1))
  return { policy, episodes, state }
}
