// Alert policies, described the way burn-rate alerts are written in practice:
// a threshold over a long window, optionally confirmed by a short window,
// optionally held for a while before it fires.

export type Severity = 'page' | 'ticket'

export interface Rule {
  severity: Severity
  /** Long window in minutes. */
  long: number
  /** Short confirming window in minutes, or 0 for none. */
  short: number
  /** Minutes the condition must hold before the alert fires (Prometheus `for`). */
  hold: number
  /** Burn-rate factor: fire when the window burned budget this many times faster than sustainable. */
  burn?: number
  /** Or a raw error ratio threshold (0.01 = 1%), for policies that ignore the SLO. */
  ratio?: number
}

export interface Policy {
  id: string
  name: string
  rules: Rule[]
}

export class PolicyError extends Error {
  override name = 'PolicyError'
}

/** The error ratio a rule fires above, for a given SLO target such as 0.999. */
export function threshold(rule: Rule, slo: number): number {
  if (rule.ratio !== undefined) return rule.ratio
  return (rule.burn ?? 1) * (1 - slo)
}

export const BUILT_IN: Policy[] = [
  {
    id: 'threshold',
    name: 'Error ratio over 1%',
    rules: [{ severity: 'page', ratio: 0.01, long: 5, short: 0, hold: 5 }],
  },
  {
    id: 'single',
    name: 'One-hour burn',
    rules: [{ severity: 'page', burn: 14.4, long: 60, short: 0, hold: 0 }],
  },
  {
    id: 'workbook',
    name: 'Workbook multiwindow',
    rules: [
      { severity: 'page', burn: 14.4, long: 60, short: 5, hold: 0 },
      { severity: 'page', burn: 6, long: 360, short: 30, hold: 0 },
      { severity: 'ticket', burn: 1, long: 4320, short: 360, hold: 0 },
    ],
  },
]

export function customFrom(base: Policy): Policy {
  return { id: 'custom', name: 'Custom', rules: base.rules.map((r) => ({ ...r })) }
}

const MAX_WINDOW = 30 * 24 * 60

export function checkPolicy(p: Policy): void {
  if (!p.rules.length) throw new PolicyError(`${p.name} has no rules.`)
  if (p.rules.length > 8) throw new PolicyError(`${p.name} has more than 8 rules.`)
  for (const r of p.rules) {
    if (r.severity !== 'page' && r.severity !== 'ticket') throw new PolicyError('Severity must be page or ticket.')
    for (const [k, v] of [['long', r.long], ['short', r.short], ['hold', r.hold]] as const) {
      if (!Number.isInteger(v) || v < 0 || v > MAX_WINDOW) throw new PolicyError(`The ${k} window must be whole minutes, at most 30 days.`)
    }
    if (r.long < 1) throw new PolicyError('The long window must be at least one minute.')
    if (r.short >= r.long) throw new PolicyError('The short window must be shorter than the long window.')
    const hasBurn = r.burn !== undefined
    const hasRatio = r.ratio !== undefined
    if (hasBurn === hasRatio) throw new PolicyError('A rule needs either a burn factor or an error ratio.')
    if (hasBurn && !(r.burn! > 0 && r.burn! <= 1000)) throw new PolicyError('The burn factor must be above 0 and at most 1000.')
    if (hasRatio && !(r.ratio! > 0 && r.ratio! <= 1)) throw new PolicyError('The error ratio must be above 0 and at most 1.')
  }
}

/** Window lengths in Prometheus duration syntax: 5m, 1h, 3d. */
export function duration(min: number): string {
  if (min % 1440 === 0) return `${min / 1440}d`
  if (min % 60 === 0) return `${min / 60}h`
  return `${min}m`
}

/** The inverse of duration(), for the CLI and the policy editor. */
export function parseDuration(s: string): number {
  const m = /^\s*(\d+)\s*([mhd])\s*$/.exec(s)
  if (!m) throw new PolicyError(`"${s}" is not a duration like 5m, 1h or 3d.`)
  return Number(m[1]) * { m: 1, h: 60, d: 1440 }[m[2] as 'm' | 'h' | 'd']
}
