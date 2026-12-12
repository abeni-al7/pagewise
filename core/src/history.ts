// A history is one row per minute: how many requests failed and how many
// were served. Everything else in Pagewise is computed from these two arrays.

export const MINUTE = 60_000

export interface History {
  name: string
  /** Epoch milliseconds of the first minute, aligned to the minute. */
  start: number
  errors: Float64Array
  total: Float64Array
  /** False when the source only gave a ratio, so every minute weighs the same. */
  weighted: boolean
  synthetic: boolean
}

export class HistoryError extends Error {
  override name = 'HistoryError'
}

/** At most 90 days of minutes, so a history always fits in a browser tab. */
export const MAX_MINUTES = 90 * 24 * 60

export function minutes(h: History): number {
  return h.total.length
}

export function timeAt(h: History, i: number): number {
  return h.start + i * MINUTE
}

/** Minute index for a timestamp, clamped to the history. */
export function indexAt(h: History, t: number): number {
  const i = Math.round((t - h.start) / MINUTE)
  return Math.max(0, Math.min(h.total.length - 1, i))
}

interface Row {
  t: number
  errors: number
  total: number
}

/** Bucket rows into whole minutes, summing duplicates and leaving gaps as zero traffic. */
function fromRows(name: string, rows: Row[], weighted: boolean): History {
  if (rows.length === 0) throw new HistoryError('The file has no data rows.')
  let lo = Infinity
  let hi = -Infinity
  for (const r of rows) {
    if (r.t < lo) lo = r.t
    if (r.t > hi) hi = r.t
  }
  const start = Math.floor(lo / MINUTE) * MINUTE
  const n = Math.floor((hi - start) / MINUTE) + 1
  if (n > MAX_MINUTES) {
    throw new HistoryError(`The history covers ${Math.round(n / 1440)} days; Pagewise reads at most 90.`)
  }
  const errors = new Float64Array(n)
  const total = new Float64Array(n)
  for (const r of rows) {
    const i = Math.floor((r.t - start) / MINUTE)
    errors[i]! += r.errors
    total[i]! += r.total
  }
  return { name, start, errors, total, weighted, synthetic: false }
}

function parseTime(raw: string, line: number): number {
  const s = raw.trim()
  if (/^\d+(\.\d+)?$/.test(s)) {
    const n = Number(s)
    // Seconds (Prometheus, date +%s) or milliseconds.
    return n < 1e11 ? n * 1000 : n
  }
  const t = Date.parse(s)
  if (Number.isNaN(t)) throw new HistoryError(`Line ${line}: "${s.slice(0, 40)}" is not a time.`)
  return t
}

function parseCount(raw: string | undefined, what: string, line: number): number {
  const n = Number((raw ?? '').trim())
  if (!Number.isFinite(n) || n < 0) throw new HistoryError(`Line ${line}: ${what} must be a number of zero or more.`)
  return n
}

/**
 * CSV with a header naming a time column and either good+total,
 * errors+total, or a single error ratio column.
 */
export function parseCsv(text: string, name = 'history'): History {
  const lines = text.split(/\r?\n/)
  const header = (lines[0] ?? '').split(',').map((c) => c.trim().toLowerCase())
  const col = (...names: string[]) => header.findIndex((c) => names.includes(c))
  const ti = col('timestamp', 'time', 'ts', 'minute', 'date')
  const gi = col('good', 'success', 'ok')
  const ei = col('errors', 'error', 'bad', 'failed', 'failures')
  const ni = col('total', 'requests', 'count', 'all')
  const ri = col('error_ratio', 'ratio', 'error_rate')
  if (ti < 0) throw new HistoryError('The CSV header needs a time column (timestamp, time or minute).')
  const mode = ni >= 0 && ei >= 0 ? 'errors' : ni >= 0 && gi >= 0 ? 'good' : ri >= 0 ? 'ratio' : null
  if (!mode) {
    throw new HistoryError('The CSV header needs good and total, errors and total, or an error_ratio column.')
  }
  const rows: Row[] = []
  for (let k = 1; k < lines.length; k++) {
    const line = lines[k]!
    if (!line.trim()) continue
    const cells = line.split(',')
    const t = parseTime(cells[ti] ?? '', k + 1)
    if (mode === 'ratio') {
      const ratio = parseCount(cells[ri], 'error_ratio', k + 1)
      if (ratio > 1) throw new HistoryError(`Line ${k + 1}: error_ratio must be between 0 and 1.`)
      rows.push({ t, errors: ratio, total: 1 })
      continue
    }
    const total = parseCount(cells[ni], 'total', k + 1)
    const bad = mode === 'errors' ? parseCount(cells[ei], 'errors', k + 1) : total - parseCount(cells[gi], 'good', k + 1)
    if (bad < 0 || bad > total) throw new HistoryError(`Line ${k + 1}: failed requests cannot exceed total.`)
    rows.push({ t, errors: bad, total })
  }
  return fromRows(name, rows, mode !== 'ratio')
}

type PromMatrix = { status?: string; data?: { resultType?: string; result?: { metric?: Record<string, string>; values?: [number, string][] }[] } }

function promValues(doc: PromMatrix, what: string): [number, number][] {
  const result = doc?.data?.result
  if (doc?.data?.resultType !== 'matrix' || !Array.isArray(result)) {
    throw new HistoryError(`The ${what} is not a Prometheus query_range matrix.`)
  }
  if (result.length !== 1) {
    throw new HistoryError(`The ${what} has ${result.length} series; aggregate it to one with sum().`)
  }
  const values = result[0]?.values
  if (!Array.isArray(values)) throw new HistoryError(`The ${what} has no values.`)
  return values.map(([t, v]) => {
    const n = Number(v)
    return [t * 1000, Number.isFinite(n) && n > 0 ? n : 0]
  })
}

/**
 * Prometheus query_range JSON: either one response for an error ratio
 * expression, or an object {errors, total} holding two responses whose
 * values are per-second rates (as sum(rate(...[1m])) returns).
 */
export function parsePrometheus(text: string, name = 'history'): History {
  let doc: unknown
  try {
    doc = JSON.parse(text)
  } catch {
    throw new HistoryError('The file is not valid JSON.')
  }
  const d = doc as Record<string, unknown>
  if (d && typeof d === 'object' && 'errors' in d && 'total' in d) {
    const errors = new Map(promValues(d.errors as PromMatrix, 'errors response'))
    const rows: Row[] = []
    for (const [t, rate] of promValues(d.total as PromMatrix, 'total response')) {
      const e = Math.min(errors.get(t) ?? 0, rate)
      rows.push({ t, errors: e * 60, total: rate * 60 })
    }
    return fromRows(name, rows, true)
  }
  const rows = promValues(d as PromMatrix, 'response').map(([t, ratio]) => ({ t, errors: Math.min(ratio, 1), total: 1 }))
  return fromRows(name, rows, false)
}

export function parseHistory(text: string, name = 'history'): History {
  const head = text.trimStart()[0]
  return head === '{' || head === '[' ? parsePrometheus(text, name) : parseCsv(text, name)
}
