import { describe, expect, it } from 'vitest'
import {
  backtest,
  BUILT_IN,
  checkPolicy,
  checkShared,
  checkout,
  duration,
  evaluate,
  historyOf,
  MINUTE,
  parseCsv,
  parseDuration,
  parseHistory,
  parsePrometheus,
  prometheusRules,
  ranked,
  Sums,
  toShared,
  type History,
  type Mark,
  type Policy,
} from '../src/index.ts'

const T0 = Date.UTC(2026, 0, 1)

/** A flat history of n minutes at 1000 requests, with error ratios set per minute. */
function flat(n: number, faults: Record<number, number> = {}, background = 0): History {
  const total = new Float64Array(n).fill(1000)
  const errors = new Float64Array(n)
  for (let i = 0; i < n; i++) errors[i] = Math.round(1000 * (faults[i] ?? background))
  return { name: 'flat', start: T0, errors, total, weighted: true, synthetic: true }
}

const at = (i: number) => T0 + i * MINUTE
const mark = (id: string, a: number, b: number, expect: Mark['expect']): Mark => ({ id, label: id, start: at(a), end: at(b), expect })

describe('reading histories', () => {
  it('reads good and total, errors and total, and ratio columns', () => {
    const a = parseCsv('timestamp,good,total\n2026-01-01T00:00:00Z,990,1000\n2026-01-01T00:01:00Z,1000,1000\n')
    expect(Array.from(a.errors)).toEqual([10, 0])
    const b = parseCsv('time,errors,total\n1767225600,5,100\n')
    expect(b.errors[0]).toBe(5)
    expect(b.start).toBe(T0)
    const c = parseCsv('minute,error_ratio\n1767225600000,0.25\n')
    expect(c.weighted).toBe(false)
    expect(c.errors[0]).toBe(0.25)
  })

  it('fills missing minutes with zero traffic', () => {
    const h = parseCsv('timestamp,errors,total\n1767225600,1,10\n1767225780,2,10\n')
    expect(Array.from(h.total)).toEqual([10, 0, 0, 10])
  })

  it('rejects failures above total, missing columns and absurd lengths', () => {
    expect(() => parseCsv('timestamp,errors,total\n1767225600,11,10\n')).toThrow(/cannot exceed/)
    expect(() => parseCsv('timestamp,latency\n1767225600,3\n')).toThrow(/good and total/)
    expect(() => parseCsv('when,errors,total\n')).toThrow(/time column/)
    expect(() => parseCsv('timestamp,errors,total\n1767225600,0,1\n1777225600,0,1\n')).toThrow(/at most 90/)
  })

  it('reads Prometheus query_range: one ratio series, or errors and total rates', () => {
    const matrix = (values: [number, string][]) => ({ status: 'success', data: { resultType: 'matrix', result: [{ metric: {}, values }] } })
    const ratio = parsePrometheus(JSON.stringify(matrix([[1767225600, '0.5'], [1767225660, 'NaN']])))
    expect(Array.from(ratio.errors)).toEqual([0.5, 0])
    const both = parseHistory(JSON.stringify({ errors: matrix([[1767225600, '1']]), total: matrix([[1767225600, '10']]) }))
    expect(both.errors[0]).toBe(60)
    expect(both.total[0]).toBe(600)
    const two = { data: { resultType: 'matrix', result: [{ values: [] }, { values: [] }] } }
    expect(() => parsePrometheus(JSON.stringify(two))).toThrow(/sum\(\)/)
  })
})

describe('windows and evaluation', () => {
  it('computes trailing window ratios like a brute-force sum', () => {
    const h = flat(50, { 3: 0.5, 10: 1, 11: 0.2 }, 0.001)
    const sums = new Sums(h)
    for (const w of [1, 5, 13]) {
      for (let i = 0; i < 50; i++) {
        let e = 0
        let t = 0
        for (let k = Math.max(0, i - w + 1); k <= i; k++) {
          e += h.errors[k]!
          t += h.total[k]!
        }
        expect(sums.ratio(i, w)).toBeCloseTo(e / t, 12)
      }
    }
  })

  it('holds a condition for `for` minutes before firing, and needs both windows', () => {
    const faults: Record<number, number> = {}
    for (let i = 20; i < 30; i++) faults[i] = 0.05
    const h = flat(60, faults)
    const held: Policy = { id: 'h', name: 'h', rules: [{ severity: 'page', ratio: 0.01, long: 1, short: 0, hold: 3 }] }
    const run = evaluate(h, new Sums(h), held, 0.999)
    expect(run.episodes).toEqual([{ severity: 'page', start: 23, end: 30, rule: 0 }])
    const both: Policy = { id: 'b', name: 'b', rules: [{ severity: 'page', burn: 14.4, long: 60, short: 5, hold: 0 }] }
    const run2 = evaluate(h, new Sums(h), both, 0.999)
    // Five-minute windows holding one 5% minute average 1%, under 14.4 x 0.1%:
    // the short window lets go three minutes after the fault, the long one would not.
    expect(run2.episodes[0]!.end).toBe(33)
  })
})

describe('scoring', () => {
  it('measures time to page, budget before the page and reset after an outage', () => {
    const faults: Record<number, number> = {}
    for (let i = 100; i < 110; i++) faults[i] = 1
    const h = flat(400, faults)
    const result = backtest(h, BUILT_IN, [mark('o', 100, 110, 'page')], 0.999, 30)
    const [threshold, single, workbook] = result.scores
    expect(workbook!.marks[0]!.delay).toBe(1)
    expect(threshold!.marks[0]!.delay).toBe(6)
    // Budget for 30 days at 1000 rpm and 99.9% is 43,200 failed requests.
    expect(result.budget).toBeCloseTo(43_200, 6)
    expect(threshold!.marks[0]!.budgetBefore).toBeCloseTo(6000 / 43_200, 6)
    // The 6h and 30m pair keeps paging until the outage leaves the 30-minute window.
    expect(workbook!.marks[0]!.reset).toBe(29)
    expect(single!.marks[0]!.reset).toBe(59)
  })

  it('counts pages outside incidents and during quiet incidents as noise', () => {
    const h = flat(600, { 50: 0.2, 300: 0.2 })
    const loud: Policy = { id: 'l', name: 'l', rules: [{ severity: 'page', ratio: 0.01, long: 5, short: 0, hold: 0 }] }
    const s = backtest(h, [loud], [mark('q', 300, 302, 'quiet')], 0.999, 30).scores[0]!
    expect(s.pages).toBe(2)
    expect(s.noisy).toHaveLength(2)
    expect(s.marks[0]!.outcome).toBe('paged')
  })

  it('counts an alert that starts within the hour after an incident as late, not missed', () => {
    const h = flat(300, { 120: 1 })
    const slow: Policy = { id: 's', name: 's', rules: [{ severity: 'page', ratio: 0.001, long: 60, short: 0, hold: 30 }] }
    const s = backtest(h, [slow], [mark('x', 120, 121, 'page')], 0.999, 30).scores[0]!
    expect(s.caught).toBe(1)
    expect(s.marks[0]!.delay).toBe(31)
  })

  it('ranks the built-in checkout history the way the incidents argue', () => {
    const sc = checkout()
    const result = backtest(sc.history, BUILT_IN, sc.marks, sc.slo, sc.periodDays)
    const by = Object.fromEntries(result.scores.map((s) => [s.policy.id, s]))
    expect(by.workbook!.caught).toBe(3)
    expect(by.workbook!.noisy).toHaveLength(0)
    expect(by.workbook!.marks.find((m) => m.mark.id === 'leak')!.outcome).toBe('ticketed')
    expect(by.single!.marks.find((m) => m.mark.id === 'leak')!.outcome).toBe('missed')
    expect(by.threshold!.noisy.length).toBeGreaterThanOrEqual(3)
    expect(ranked(result.scores).at(-1)!.policy.id).toBe('threshold')
  })

  it('generates the same synthetic history every time', () => {
    const a = checkout().history
    const b = checkout().history
    expect(a.errors).toEqual(b.errors)
    expect(a.total.length).toBe(14 * 1440)
  })
})

describe('policies and rules', () => {
  it('round-trips Prometheus durations', () => {
    for (const m of [5, 30, 60, 360, 4320, 90]) expect(parseDuration(duration(m))).toBe(m)
    expect(duration(90)).toBe('90m')
    expect(() => parseDuration('1w')).toThrow()
  })

  it('rejects malformed policies', () => {
    const bad = (rule: object) => () => checkPolicy({ id: 'x', name: 'x', rules: [rule as never] })
    expect(bad({ severity: 'page', burn: 2, long: 5, short: 5, hold: 0 })).toThrow(/shorter/)
    expect(bad({ severity: 'page', burn: 2, ratio: 0.1, long: 5, short: 0, hold: 0 })).toThrow(/either/)
    expect(bad({ severity: 'sms', burn: 2, long: 5, short: 0, hold: 0 })).toThrow(/Severity/)
    expect(bad({ severity: 'page', burn: 2, long: 1.5, short: 0, hold: 0 })).toThrow(/whole minutes/)
  })

  it('writes one recording rule per window and one alert per rule', () => {
    const yaml = prometheusRules(BUILT_IN[2]!, 0.999, { service: 'checkout', errors: 'e{job="c"}', total: 't{job="c"}' })
    expect(yaml.match(/- record:/g)).toHaveLength(5)
    expect(yaml.match(/- alert: CheckoutErrorBudgetBurn/g)).toHaveLength(3)
    expect(yaml).toContain('slo:sli_error:ratio_rate1h{slo="checkout"} > (14.4 * 0.001)')
    expect(yaml).toContain('severity: ticket')
    const t = prometheusRules(BUILT_IN[0]!, 0.999, { service: 'api', errors: 'e', total: 't' })
    expect(t).toContain('for: 5m')
    expect(t).toContain('> 0.01')
  })

  it('refuses names and selectors that could break out of the YAML', () => {
    const target = { service: 'checkout', errors: 'e', total: 't' }
    expect(() => prometheusRules(BUILT_IN[2]!, 0.999, { ...target, service: 'a: b' })).toThrow(/service name/)
    expect(() => prometheusRules(BUILT_IN[2]!, 0.999, { ...target, errors: 'e\n  - alert: X' })).toThrow(/one line/)
  })
})

describe('sharing', () => {
  it('stores built-in histories by name and uploads as counts', () => {
    const sc = checkout()
    const doc = checkShared(JSON.parse(JSON.stringify(toShared(sc.history, 'checkout', 0.999, 30, sc.marks, BUILT_IN))))
    expect(doc.history).toBeUndefined()
    expect(historyOf(doc).total.length).toBe(14 * 1440)
    const h = flat(30, { 4: 0.5 })
    const up = checkShared(JSON.parse(JSON.stringify(toShared(h, null, 0.99, 7, [], [BUILT_IN[1]!]))))
    expect(historyOf(up).errors[4]).toBe(500)
  })

  it('rejects malformed or oversized scenarios', () => {
    const base = toShared(flat(10), null, 0.999, 30, [], [BUILT_IN[0]!])
    const bad = (patch: object) => () => checkShared({ ...JSON.parse(JSON.stringify(base)), ...patch })
    expect(bad({ v: 2 })).toThrow()
    expect(bad({ slo: 1 })).toThrow(/SLO/)
    expect(bad({ builtIn: '__proto__', history: undefined })).toThrow(/built-in/)
    expect(bad({ history: { ...base.history, errors: [5, ...Array(9).fill(0)], total: [1, ...Array(9).fill(1)] } })).toThrow(/Minute 0/)
    expect(bad({ history: { ...base.history, errors: Array(43_201).fill(0), total: Array(43_201).fill(1) } })).toThrow(/30 days/)
    expect(bad({ policies: [{ id: 'x', name: 'x', rules: [{ severity: 'page', burn: -1, long: 5, short: 0, hold: 0 }] }] })).toThrow()
  })
})
