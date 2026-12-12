// Numbers as the scorecard prints them.

export function pct(x: number, digits = 1): string {
  if (x > 0 && x < 0.001) return '<0.1%'
  return `${(x * 100).toFixed(digits)}%`
}

export function sloText(slo: number): string {
  return `${Number((slo * 100).toFixed(3))}%`
}

/** Minutes as 7m, 2h 05m or 1d 4h. */
export function mins(m: number | null): string {
  if (m === null) return '–'
  const r = Math.round(m)
  if (r < 60) return `${r}m`
  if (r < 1440) {
    const h = Math.floor(r / 60)
    const mm = r % 60
    return mm ? `${h}h ${String(mm).padStart(2, '0')}m` : `${h}h`
  }
  const d = Math.floor(r / 1440)
  const h = Math.round((r % 1440) / 60)
  return h ? `${d}d ${h}h` : `${d}d`
}

const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' })

export const dayLabel = (t: number) => DAY.format(t)
export const timeLabel = (t: number) => TIME.format(t)
export const stamp = (t: number) => `${DAY.format(t)}, ${TIME.format(t)} UTC`

export function burnText(x: number): string {
  if (x >= 100) return `${Math.round(x)}x`
  if (x >= 10) return `${x.toFixed(1).replace(/\.0$/, '')}x`
  return `${Number(x.toFixed(2))}x`
}
