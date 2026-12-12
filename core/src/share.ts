// What a shared link stores: the scenario, never anything else. A built-in
// history is stored by name; an uploaded one as per-minute counts.

import { MINUTE, type History } from './history.ts'
import { checkPolicy, type Policy } from './policy.ts'
import { SCENARIOS } from './scenario.ts'
import type { Mark } from './score.ts'

export const SHARE_LIMITS = {
  /** 30 days of minutes. */
  minutes: 30 * 1440,
  marks: 50,
  policies: 6,
  /** Bytes of JSON the server accepts. */
  bytes: 1_500_000,
} as const

export interface SharedScenario {
  v: 1
  name: string
  slo: number
  periodDays: number
  marks: Mark[]
  policies: Policy[]
  /** A built-in history by id, or the counts of an uploaded one. */
  builtIn?: string
  history?: { start: number; errors: number[]; total: number[]; weighted: boolean }
}

export class ShareError extends Error {
  override name = 'ShareError'
}

export function toShared(
  h: History,
  builtIn: string | null,
  slo: number,
  periodDays: number,
  marks: Mark[],
  policies: Policy[],
): SharedScenario {
  const doc: SharedScenario = { v: 1, name: h.name, slo, periodDays, marks, policies }
  if (builtIn) doc.builtIn = builtIn
  else {
    if (h.total.length > SHARE_LIMITS.minutes) {
      throw new ShareError('Only the last 30 days of a history can be shared; this one is longer.')
    }
    // Counts are whole requests for weighted histories; ratios keep 6 digits.
    const round = h.weighted ? Math.round : (x: number) => Math.round(x * 1e6) / 1e6
    doc.history = { start: h.start, errors: Array.from(h.errors, round), total: Array.from(h.total, round), weighted: h.weighted }
  }
  return doc
}

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const isText = (x: unknown, max: number): x is string => typeof x === 'string' && x.length > 0 && x.length <= max

/** Throws unless the document is a well-formed scenario within the limits. */
export function checkShared(doc: unknown): SharedScenario {
  const d = doc as SharedScenario
  if (!d || typeof d !== 'object' || d.v !== 1) throw new ShareError('Not a Pagewise scenario.')
  if (!isText(d.name, 120)) throw new ShareError('The name must be 1 to 120 characters.')
  if (!isNum(d.slo) || d.slo <= 0.5 || d.slo >= 1) throw new ShareError('The SLO target must be between 50% and 100%.')
  if (!Number.isInteger(d.periodDays) || d.periodDays < 1 || d.periodDays > 90) throw new ShareError('The budget period must be 1 to 90 days.')
  if (!Array.isArray(d.marks) || d.marks.length > SHARE_LIMITS.marks) throw new ShareError('Too many incidents.')
  for (const m of d.marks) {
    if (!isText(m?.id, 40) || !isText(m.label, 80) || !isNum(m.start) || !isNum(m.end) || m.end <= m.start) {
      throw new ShareError('An incident is malformed.')
    }
    if (!['page', 'ticket', 'quiet'].includes(m.expect)) throw new ShareError('An incident has an unknown expectation.')
  }
  if (!Array.isArray(d.policies) || !d.policies.length || d.policies.length > SHARE_LIMITS.policies) {
    throw new ShareError('A scenario needs 1 to 6 policies.')
  }
  for (const p of d.policies) {
    if (!isText(p?.id, 40) || !isText(p.name, 60) || !Array.isArray(p.rules)) throw new ShareError('A policy is malformed.')
    checkPolicy(p)
  }
  if (d.builtIn !== undefined) {
    if (!Object.hasOwn(SCENARIOS, d.builtIn) || d.history !== undefined) throw new ShareError('Unknown built-in history.')
  } else {
    const h = d.history
    if (!h || !isNum(h.start) || h.start % MINUTE !== 0 || typeof h.weighted !== 'boolean') throw new ShareError('The history is malformed.')
    if (!Array.isArray(h.errors) || !Array.isArray(h.total) || h.errors.length !== h.total.length) {
      throw new ShareError('The history columns differ in length.')
    }
    if (!h.total.length || h.total.length > SHARE_LIMITS.minutes) throw new ShareError('A shared history holds 1 minute to 30 days.')
    for (let i = 0; i < h.total.length; i++) {
      const e = h.errors[i]
      const t = h.total[i]
      if (!isNum(e) || !isNum(t) || e < 0 || t < 0 || e > t) throw new ShareError(`Minute ${i} of the history is malformed.`)
    }
  }
  return d
}

export function historyOf(doc: SharedScenario): History {
  if (doc.builtIn) {
    const s = SCENARIOS[doc.builtIn]!()
    return s.history
  }
  const h = doc.history!
  return {
    name: doc.name,
    start: h.start,
    errors: Float64Array.from(h.errors),
    total: Float64Array.from(h.total),
    weighted: h.weighted,
    synthetic: false,
  }
}
