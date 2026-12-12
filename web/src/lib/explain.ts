// The Explain prompt. Gemini sees the scorecard and incident labels, never the
// series, and cites policies as [P1] and incidents as [I1] so every claim can
// be traced back to a row.

import { duration, type Backtest, type Policy, type Rule } from '@pagewise/core'
import { mins, pct, sloText } from './format.ts'

function ruleText(r: Rule): string {
  const when = r.ratio !== undefined ? `error ratio > ${pct(r.ratio, 2)}` : `burn > ${r.burn}x`
  const windows = r.short ? `${duration(r.long)} and ${duration(r.short)}` : duration(r.long)
  const hold = r.hold ? `, held ${duration(r.hold)}` : ''
  return `${r.severity}: ${when} over ${windows}${hold}`
}

export function policyText(p: Policy): string {
  return p.rules.map(ruleText).join('; ')
}

export function buildPrompt(result: Backtest): string {
  const { scores } = result
  const marks = scores[0]?.marks.map((m) => m.mark) ?? []
  const lines: string[] = []
  lines.push(
    'You are reviewing a backtest of SLO alerting policies for an on-call team.',
    `SLO target ${sloText(result.slo)} of requests succeed, error budget measured over ${result.periodDays} days.`,
    `The history covers ${Math.round(result.history.total.length / 1440)} days. "Budget before" is the share of the ${result.periodDays}-day error budget spent between the start of an incident and the first alert.`,
    '',
    'Incidents (expected response in brackets):',
  )
  marks.forEach((m, i) => lines.push(`[I${i + 1}] ${m.label} (${m.expect}), lasting ${mins((m.end - m.start) / 60000)}`))
  lines.push('', 'Policies and how each handled every incident:')
  scores.forEach((s, i) => {
    lines.push(
      `[P${i + 1}] ${s.policy.name}: ${policyText(s.policy)}`,
      `  caught ${s.caught} of ${s.shouldPage} page incidents; noisy pages ${s.noisy.length}; paged for ticket-level incidents ${s.loud}; median time to page ${mins(s.medianDelay)}; worst budget before page ${pct(s.worstBudget)}; median reset ${mins(s.medianReset)}; ${s.pages} pages and ${s.tickets} tickets in total.`,
    )
    s.marks.forEach((m, k) => {
      const what = m.delay === null ? 'nothing fired' : `${m.outcome} after ${mins(m.delay)}`
      lines.push(`  [I${k + 1}] ${what}; budget before ${pct(m.budgetBefore)}${m.pages > 1 ? `; ${m.pages} separate pages` : ''}`)
    })
  })
  lines.push(
    '',
    'Write at most 170 words in plain prose, no headings, no bullet points, no bold.',
    'Say which policy you would ship for this service and why, then the one change you would test next.',
    'Weigh missed incidents first, then noisy pages, then budget spent before paging.',
    'Cite every policy as [P1] and every incident as [I1]. Use only the numbers above; do not invent incidents, policies or figures.',
  )
  return lines.join('\n')
}

/** Splits the answer into text and citations, flagging any citation that does not exist. */
export function citations(text: string, policies: number, incidents: number): { text: string; ref?: { kind: 'P' | 'I'; n: number; known: boolean } }[] {
  const out: { text: string; ref?: { kind: 'P' | 'I'; n: number; known: boolean } }[] = []
  const re = /\[(P|I)(\d{1,2})\]/g
  let last = 0
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) })
    const kind = m[1] as 'P' | 'I'
    const n = Number(m[2])
    out.push({ text: m[0], ref: { kind, n, known: n >= 1 && n <= (kind === 'P' ? policies : incidents) } })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last) })
  return out
}
