import { describe, expect, it } from 'vitest'
import { backtest, BUILT_IN, checkout, MINUTE } from '@pagewise/core'
import { around, bucketFor, ticks } from '../src/lib/axis.ts'
import { buildPrompt, citations } from '../src/lib/explain.ts'
import { mins, pct } from '../src/lib/format.ts'
import { sharedIdFromPath } from '../src/lib/share.ts'

const sc = checkout()
const result = backtest(sc.history, BUILT_IN, sc.marks, sc.slo, sc.periodDays)

describe('explain prompt', () => {
  it('carries the scorecard and labels but never the series', () => {
    const prompt = buildPrompt(result)
    expect(prompt).toContain('[P3] Workbook multiwindow')
    expect(prompt).toContain('[I1] Checkout outage (page)')
    // No per-minute counts: the largest number in the prompt is a summary figure.
    const longest = Math.max(...(prompt.match(/\d+/g) ?? []).map((d) => d.length))
    expect(longest).toBeLessThan(6)
    expect(prompt.length).toBeLessThan(6000)
  })

  it('flags citations that point at nothing', () => {
    const parts = citations('Ship [P2], it caught [I1] but not [I9].', 3, 5)
    expect(parts.filter((p) => p.ref).map((p) => [p.text, p.ref!.known])).toEqual([
      ['[P2]', true],
      ['[I1]', true],
      ['[I9]', false],
    ])
  })
})

describe('axis', () => {
  it('ticks on the clock and labels midnights with the day', () => {
    const t = ticks(sc.history, { a: 0, b: 14 * 1440 }, 900)
    expect(t[0]!.major).toBe(true)
    expect(t[0]!.label).toMatch(/^[A-Z][a-z]{2} \d{1,2} Nov$/)
    expect(t.every((k) => k.i % 1440 === 0 || !k.major)).toBe(true)
  })

  it('zooms around a span without leaving the history', () => {
    expect(around(sc.history, 10, 20)).toEqual({ a: 0, b: 80 })
    const n = sc.history.total.length
    expect(around(sc.history, n - 5, n).b).toBe(n)
    expect(bucketFor({ a: 0, b: 20160 }, 900)).toBe(120)
  })
})

describe('formatting and links', () => {
  it('prints minutes and shares the way the scorecard reads', () => {
    expect(mins(null)).toBe('–')
    expect(mins(7)).toBe('7m')
    expect(mins(125)).toBe('2h 05m')
    expect(mins(1500)).toBe('1d 1h')
    expect(pct(0.0004)).toBe('<0.1%')
    expect(pct(0.239)).toBe('23.9%')
  })

  it('accepts only well-formed share paths', () => {
    expect(sharedIdFromPath('/s/abcdefghijklmnopqrstuvwxyz')).toBe('abcdefghijklmnopqrstuvwxyz')
    expect(sharedIdFromPath('/s/../../etc')).toBeNull()
    expect(sharedIdFromPath('/s/ABCDEFGHIJKLMNOPQRSTUVWXYZ')).toBeNull()
    expect(MINUTE).toBe(60000)
  })
})
