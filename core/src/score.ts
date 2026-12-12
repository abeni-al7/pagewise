// Scoring a run against the incidents the user marked on the timeline.

import { evaluate, Sums, type Episode, type Run } from './evaluate.ts'
import { indexAt, MINUTE, type History } from './history.ts'
import type { Policy } from './policy.ts'

export type Expect = 'page' | 'ticket' | 'quiet'

export interface Mark {
  id: string
  label: string
  /** Epoch milliseconds. */
  start: number
  end: number
  expect: Expect
}

/** An alert that starts within this long after an incident ends still counts as catching it, late. */
export const LATE = 60

export type Outcome =
  | 'paged' // a page fired; right for page marks, noise for quiet marks, loud for ticket marks
  | 'ticketed' // only a ticket fired
  | 'missed' // nothing fired

export interface MarkScore {
  mark: Mark
  outcome: Outcome
  /** Minutes from the start of the incident to the first alert, or null when nothing fired. */
  delay: number | null
  /** Share of the period budget spent between the start of the incident and the first alert (or the end, if missed). */
  budgetBefore: number
  /** Minutes the alert kept firing after the incident ended, or null. */
  reset: number | null
  /** Pages fired during the incident, counting each separate firing. */
  pages: number
}

export interface PolicyScore {
  policy: Policy
  run: Run
  marks: MarkScore[]
  shouldPage: number
  caught: number
  missed: number
  /** Pages for a ticket-worthy event. */
  loud: number
  /** Pages outside every page or ticket incident, or during one marked quiet. */
  noisy: Episode[]
  pages: number
  tickets: number
  /** Median minutes to page over caught page incidents. */
  medianDelay: number | null
  /** Largest share of budget spent before a page incident paged (or ended, if missed). */
  worstBudget: number
  /** Median minutes the page kept firing after incidents ended. */
  medianReset: number | null
}

export interface Backtest {
  history: History
  slo: number
  periodDays: number
  /** Error budget for one period, in failed requests. */
  budget: number
  /** Cumulative share of the period budget spent, per minute. */
  spent: Float64Array
  scores: PolicyScore[]
}

export function periodBudget(h: History, slo: number, periodDays: number): number {
  let sum = 0
  for (let i = 0; i < h.total.length; i++) sum += h.total[i]!
  const perMinute = h.total.length ? sum / h.total.length : 0
  return (1 - slo) * perMinute * periodDays * 1440
}

function median(xs: number[]): number | null {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

interface Span {
  a: number
  b: number
}

function overlaps(e: Episode, s: Span): boolean {
  return e.start < s.b && e.end > s.a
}

function scoreMark(h: History, sums: Sums, budget: number, run: Run, mark: Mark): MarkScore {
  const a = indexAt(h, mark.start)
  const end = Math.max(a + 1, indexAt(h, mark.end))
  const span = { a, b: Math.min(h.total.length, end + LATE) }
  const hits = run.episodes.filter((e) => overlaps(e, span))
  const pages = hits.filter((e) => e.severity === 'page')
  const first = pages[0] ?? hits[0]
  const outcome: Outcome = pages.length ? 'paged' : hits.length ? 'ticketed' : 'missed'
  // An alert lit in minute i is evaluated at the end of that minute.
  const at = first ? Math.max(first.start, a) + 1 : end
  const last = first ? hits.filter((e) => e.severity === first.severity).at(-1)! : null
  return {
    mark,
    outcome,
    delay: first ? at - a : null,
    budgetBefore: budget > 0 ? sums.errorsIn(a, at) / budget : 0,
    reset: last ? Math.max(0, last.end - end) : null,
    pages: pages.length,
  }
}

export function score(h: History, sums: Sums, budget: number, run: Run, marks: Mark[]): PolicyScore {
  const scored = marks.map((m) => scoreMark(h, sums, budget, run, m))
  const covered: Span[] = []
  const quiet: Span[] = []
  for (const m of marks) {
    const a = indexAt(h, m.start)
    const span = { a, b: Math.max(a + 1, indexAt(h, m.end)) + LATE }
    ;(m.expect === 'quiet' ? quiet : covered).push(span)
  }
  const pageEps = run.episodes.filter((e) => e.severity === 'page')
  const noisy = pageEps.filter((e) => quiet.some((s) => overlaps(e, s)) || !covered.some((s) => overlaps(e, s)))
  const pageMarks = scored.filter((s) => s.mark.expect === 'page')
  const caught = pageMarks.filter((s) => s.outcome === 'paged')
  return {
    policy: run.policy,
    run,
    marks: scored,
    shouldPage: pageMarks.length,
    caught: caught.length,
    missed: pageMarks.length - caught.length,
    loud: scored.filter((s) => s.mark.expect === 'ticket' && s.outcome === 'paged').length,
    noisy,
    pages: pageEps.length,
    tickets: run.episodes.length - pageEps.length,
    medianDelay: median(caught.map((s) => s.delay!)),
    worstBudget: pageMarks.reduce((w, s) => Math.max(w, s.budgetBefore), 0),
    medianReset: median(caught.map((s) => s.reset!).filter((r) => r !== null)),
  }
}

export function backtest(h: History, policies: Policy[], marks: Mark[], slo: number, periodDays: number): Backtest {
  const sums = new Sums(h)
  const budget = periodBudget(h, slo, periodDays)
  const n = h.total.length
  const spent = new Float64Array(n)
  for (let i = 0; i < n; i++) spent[i] = budget > 0 ? sums.errors[i + 1]! / budget : 0
  const scores = policies.map((p) => score(h, sums, budget, evaluate(h, sums, p, slo), marks))
  return { history: h, slo, periodDays, budget, spent, scores }
}

/** Missed incidents first, then noise, then the budget spent before paging. */
export function ranked(scores: PolicyScore[]): PolicyScore[] {
  return [...scores].sort(
    (x, y) => x.missed - y.missed || x.noisy.length - y.noisy.length || x.loud - y.loud || x.worstBudget - y.worstBudget,
  )
}

export function minutesBetween(a: number, b: number): number {
  return Math.round((b - a) / MINUTE)
}
