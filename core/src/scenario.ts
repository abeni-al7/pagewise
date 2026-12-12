// Built-in synthetic histories. Generated from a fixed seed so every run, test
// and screenshot shows the same numbers; always labelled synthetic.

import { MINUTE, type History } from './history.ts'
import type { Mark } from './score.ts'

export interface Scenario {
  id: string
  title: string
  description: string
  history: History
  marks: Mark[]
  slo: number
  periodDays: number
}

/** mulberry32: small, fast and good enough for noise. */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function poisson(lambda: number, r: () => number): number {
  if (lambda <= 0) return 0
  if (lambda > 30) {
    // Normal approximation, by Box-Muller.
    const z = Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r())
    return Math.max(0, Math.round(lambda + z * Math.sqrt(lambda)))
  }
  const l = Math.exp(-lambda)
  let k = 0
  let p = 1
  do {
    k++
    p *= r()
  } while (p > l)
  return k - 1
}

interface Fault {
  /** Minutes from the start of the history. */
  at: number
  minutes: number
  ratio: number
}

const DAY = 1440
const at = (day: number, hh: number, mm = 0) => day * DAY + hh * 60 + mm

function generate(name: string, start: number, days: number, seed: number, background: number, faults: Fault[]): History {
  const r = rng(seed)
  const n = days * DAY
  const errors = new Float64Array(n)
  const total = new Float64Array(n)
  const extra = new Float64Array(n)
  for (const f of faults) for (let i = f.at; i < f.at + f.minutes && i < n; i++) extra[i] = Math.max(extra[i]!, f.ratio)
  for (let i = 0; i < n; i++) {
    const hour = ((i % DAY) / 60 + 24) % 24
    const weekday = new Date(start + i * MINUTE).getUTCDay()
    const weekend = weekday === 0 || weekday === 6 ? 0.68 : 1
    // Traffic peaks mid-afternoon UTC and bottoms out before dawn.
    const shape = 0.55 + 0.45 * Math.sin(((hour - 9) / 24) * 2 * Math.PI)
    const rpm = (260 + 1150 * shape) * weekend
    const t = poisson(rpm, r)
    const p = Math.max(background * (0.6 + 0.8 * r()), extra[i]!)
    total[i] = t
    errors[i] = Math.min(t, poisson(t * p, r))
  }
  return { name, start, errors, total, weighted: true, synthetic: true }
}

function mark(id: string, label: string, start: number, a: number, minutes: number, expect: Mark['expect']): Mark {
  return { id, label, start: start + a * MINUTE, end: start + (a + minutes) * MINUTE, expect }
}

/** Fourteen days of a checkout API with five marked incidents. */
export function checkout(): Scenario {
  const start = Date.UTC(2026, 10, 2) // Monday 2 November 2026
  const blips = [0, 25, 50].map((m) => ({ at: at(9, 11, m), minutes: 2, ratio: 0.08 }))
  const flaps = Array.from({ length: 12 }, (_, k) => ({ at: at(11, 2, 15 * k), minutes: 2, ratio: 0.5 }))
  const faults: Fault[] = [
    { at: at(2, 14, 20), minutes: 9, ratio: 1 },
    { at: at(5, 15), minutes: 30 * 60, ratio: 0.004 },
    { at: at(7, 19, 10), minutes: 240, ratio: 0.03 },
    ...blips,
    ...flaps,
  ]
  const history = generate('Checkout API (synthetic)', start, 14, 20261102, 0.0002, faults)
  const marks: Mark[] = [
    mark('outage', 'Checkout outage', start, at(2, 14, 20), 9, 'page'),
    mark('leak', 'Slow leak after config push', start, at(5, 15), 30 * 60, 'ticket'),
    mark('brownout', 'Payment provider brownout', start, at(7, 19, 10), 240, 'page'),
    mark('deploys', 'Rolling deploy blips', start, at(9, 11), 52, 'quiet'),
    mark('flapping', 'Flapping upstream', start, at(11, 2), 167, 'page'),
  ]
  return {
    id: 'checkout',
    title: 'Checkout API, 14 days',
    description: 'A synthetic history: daily traffic cycle, 0.02% background errors, five incidents.',
    history,
    marks,
    slo: 0.999,
    periodDays: 30,
  }
}

export const SCENARIOS: Record<string, () => Scenario> = { checkout }
