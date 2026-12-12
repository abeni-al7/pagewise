// One time axis shared by the chart and the policy lanes, in minute indexes.

import { MINUTE, type History } from '@pagewise/core'

export interface View {
  a: number
  b: number
}

export const fullView = (h: History): View => ({ a: 0, b: h.total.length })

export function xOf(v: View, width: number, i: number): number {
  return ((i - v.a) / (v.b - v.a)) * width
}

export function indexOf(v: View, width: number, x: number): number {
  return Math.round(v.a + (x / width) * (v.b - v.a))
}

const STEPS = [15, 30, 60, 180, 360, 720, 1440, 2880, 10080]

export interface Tick {
  i: number
  label: string
  major: boolean
}

const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const HM = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' })

/** Ticks at least `gap` pixels apart, on whole minutes of the clock. */
export function ticks(h: History, v: View, width: number, gap = 96): Tick[] {
  const span = v.b - v.a
  const step = STEPS.find((s) => (s / span) * width >= gap) ?? STEPS.at(-1)!
  const startMinute = Math.round(h.start / MINUTE)
  const first = Math.ceil((startMinute + v.a) / step) * step - startMinute
  const out: Tick[] = []
  for (let i = first; i < v.b; i += step) {
    const t = h.start + i * MINUTE
    const midnight = (startMinute + i) % 1440 === 0
    out.push({ i, label: midnight ? DAY.format(t) : HM.format(t), major: midnight })
  }
  return out
}

const BUCKETS = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440]

/** A bucket size, in minutes, that gives bars about `px` pixels wide. */
export function bucketFor(v: View, width: number, px = 3): number {
  const want = ((v.b - v.a) / width) * px
  return BUCKETS.find((b) => b >= want) ?? 1440
}

/** Zoom to a span with some context either side, clamped to the history. */
export function around(h: History, a: number, b: number, pad = 0.6): View {
  const n = h.total.length
  const span = Math.max(b - a, 30)
  const extra = Math.max(60, Math.round(span * pad))
  return { a: Math.max(0, a - extra), b: Math.min(n, b + extra) }
}
