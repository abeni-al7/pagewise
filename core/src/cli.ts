#!/usr/bin/env node
// pagewise backtest <history> | pagewise rules: the same core the web app runs.

import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import { HistoryError, MINUTE, parseHistory, type History } from './history.ts'
import { BUILT_IN, PolicyError, type Policy } from './policy.ts'
import { prometheusRules } from './rules.ts'
import { SCENARIOS } from './scenario.ts'
import { backtest, ranked, type Mark, type PolicyScore } from './score.ts'

const USAGE = `Usage:
  pagewise backtest <history.csv|query_range.json> [options]
  pagewise backtest --scenario checkout [options]
  pagewise rules --service <name> [--policy workbook] [--slo 99.9] [--errors <selector>] [--total <selector>]

Backtest options:
  --slo <percent>      SLO target, default 99.9
  --period <days>      budget period, default 30
  --policy <id>        threshold, single, workbook or all (default all)
  --marks <file>       JSON array of incidents: {id, label, start, end, expect: page|ticket|quiet}
  --fail-on <what>     missed (default), noisy, any or never: exit 1 when the first policy listed does that
  --format <f>         text (default) or json
`

function fail(message: string, code = 2): never {
  process.stderr.write(`pagewise: ${message}\n`)
  process.exit(code)
}

function sloOf(raw: string | undefined): number {
  const pct = Number(raw ?? '99.9')
  if (!(pct > 50 && pct < 100)) fail('--slo is a percentage between 50 and 100, such as 99.9')
  return pct / 100
}

function policiesOf(raw: string | undefined): Policy[] {
  if (!raw || raw === 'all') return BUILT_IN
  const p = BUILT_IN.find((b) => b.id === raw)
  if (!p) fail(`unknown policy "${raw}"; use threshold, single, workbook or all`)
  return [p]
}

function marksOf(path: string, h: History): Mark[] {
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    fail(`${path} is not readable JSON`)
  }
  if (!Array.isArray(raw)) fail(`${path} must hold a JSON array of incidents`)
  return raw.map((m, i) => {
    const start = typeof m.start === 'number' ? m.start : Date.parse(m.start)
    const end = typeof m.end === 'number' ? m.end : Date.parse(m.end)
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) fail(`incident ${i + 1} needs a start before its end`)
    if (!['page', 'ticket', 'quiet'].includes(m.expect)) fail(`incident ${i + 1} needs expect: page, ticket or quiet`)
    if (start < h.start || start > h.start + h.total.length * MINUTE) fail(`incident ${i + 1} starts outside the history`)
    return { id: String(m.id ?? i + 1), label: String(m.label ?? `Incident ${i + 1}`), start, end, expect: m.expect }
  })
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`
const mins = (x: number | null) => (x === null ? '-' : x < 120 ? `${Math.round(x)}m` : `${(x / 60).toFixed(1)}h`)

function text(scores: PolicyScore[], h: History, slo: number): string {
  const lines = [`${h.name}: ${Math.round(h.total.length / 1440)} days, SLO ${(slo * 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}%`, '']
  const head = ['Policy', 'Caught', 'Noisy', 'Loud', 'Time to page', 'Budget before page', 'Reset']
  const rows = scores.map((s) => [
    s.policy.name,
    `${s.caught}/${s.shouldPage}`,
    String(s.noisy.length),
    String(s.loud),
    mins(s.medianDelay),
    pct(s.worstBudget),
    mins(s.medianReset),
  ])
  const width = head.map((c, i) => Math.max(c.length, ...rows.map((r) => r[i]!.length)))
  for (const r of [head, ...rows]) lines.push(r.map((c, i) => (i ? c.padStart(width[i]!) : c.padEnd(width[i]!))).join('  '))
  for (const s of scores) {
    lines.push('', s.policy.name)
    for (const m of s.marks) {
      const repeat = m.pages > 1 ? ` (${m.pages} separate pages)` : ''
      const when =
        m.delay === null
          ? `nothing fired, ${pct(m.budgetBefore)} of budget spent`
          : `${m.outcome} after ${mins(m.delay)}, ${pct(m.budgetBefore)} of budget spent${repeat}`
      lines.push(`  ${m.mark.expect.padEnd(6)} ${m.mark.label}: ${when}`)
    }
  }
  return lines.join('\n') + '\n'
}

function runBacktest(args: string[]): void {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      scenario: { type: 'string' },
      slo: { type: 'string' },
      period: { type: 'string' },
      policy: { type: 'string' },
      marks: { type: 'string' },
      'fail-on': { type: 'string', default: 'missed' },
      format: { type: 'string', default: 'text' },
    },
  })
  let h: History
  let marks: Mark[] = []
  let slo = sloOf(values.slo)
  if (values.scenario) {
    const make = Object.hasOwn(SCENARIOS, values.scenario) ? SCENARIOS[values.scenario] : undefined
    if (!make) fail(`unknown scenario "${values.scenario}"; try checkout`)
    const s = make()
    h = s.history
    marks = s.marks
    if (values.slo === undefined) slo = s.slo
  } else {
    const file = positionals[0]
    if (!file) fail(USAGE.trim())
    h = parseHistory(readFileSync(file, 'utf8'), basename(file))
  }
  if (values.marks) marks = marksOf(values.marks, h)
  const period = Number(values.period ?? '30')
  if (!Number.isInteger(period) || period < 1 || period > 90) fail('--period is whole days, 1 to 90')
  const result = backtest(h, policiesOf(values.policy), marks, slo, period)
  const scores = values.policy ? result.scores : ranked(result.scores)
  if (values.format === 'json') {
    const out = scores.map((s) => ({
      policy: s.policy,
      caught: s.caught,
      shouldPage: s.shouldPage,
      noisy: s.noisy.length,
      loud: s.loud,
      medianDelayMinutes: s.medianDelay,
      worstBudgetBeforePage: s.worstBudget,
      medianResetMinutes: s.medianReset,
      incidents: s.marks.map((m) => ({ id: m.mark.id, expect: m.mark.expect, outcome: m.outcome, delayMinutes: m.delay, budgetBefore: m.budgetBefore, resetMinutes: m.reset })),
    }))
    process.stdout.write(JSON.stringify(out, null, 2) + '\n')
  } else if (values.format === 'text') {
    process.stdout.write(text(scores, h, slo))
  } else fail('--format is text or json')

  const first = result.scores[0]!
  const failOn = values['fail-on']
  const bad =
    failOn === 'missed' ? first.missed > 0 : failOn === 'noisy' ? first.noisy.length > 0 : failOn === 'any' ? first.missed + first.noisy.length > 0 : false
  if (!['missed', 'noisy', 'any', 'never'].includes(failOn!)) fail('--fail-on is missed, noisy, any or never')
  if (bad) process.exit(1)
}

function runRules(args: string[]): void {
  const { values } = parseArgs({
    args,
    options: {
      service: { type: 'string' },
      policy: { type: 'string', default: 'workbook' },
      slo: { type: 'string' },
      errors: { type: 'string' },
      total: { type: 'string' },
    },
  })
  if (!values.service) fail('rules needs --service, such as --service checkout')
  const policy = policiesOf(values.policy)[0]!
  const svc = values.service
  process.stdout.write(
    prometheusRules(policy, sloOf(values.slo), {
      service: svc,
      errors: values.errors ?? `http_requests_total{job="${svc}",code=~"5.."}`,
      total: values.total ?? `http_requests_total{job="${svc}"}`,
    }),
  )
}

const [command, ...rest] = process.argv.slice(2)
try {
  if (command === 'backtest') runBacktest(rest)
  else if (command === 'rules') runRules(rest)
  else process.stdout.write(USAGE)
} catch (err) {
  if (err instanceof HistoryError || err instanceof PolicyError) fail(err.message)
  if (err instanceof Error && 'code' in err && err.code === 'ENOENT') fail(err.message)
  if (err instanceof TypeError && /parseArgs|option/i.test(String(err.message))) fail(err.message)
  throw err
}
