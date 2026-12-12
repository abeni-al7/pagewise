import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { indexAt, threshold, type Backtest, type Mark, type Policy, type Run } from '@pagewise/core'
import { bucketFor, indexOf, ticks, xOf, type View } from '../lib/axis.ts'
import { burnText, pct, stamp } from '../lib/format.ts'

interface Props {
  result: Backtest
  width: number
  view: View
  policy: Policy | null
  run: Run | null
  marks: Mark[]
  focus: string | null
  onSpan: (a: number, b: number) => void
  onPickMark: (id: string) => void
}

/** The label column shared with the lanes; matches --gutter in app.css. */
export const gutterFor = (width: number) => (width < 640 ? 92 : 176)
const LABELS = 40
const WORM = 196
const GAP = 24
const MAN = 78
const AXIS = 24
const TOP_WORM = LABELS
const TOP_MAN = LABELS + WORM + GAP
const HEIGHT = TOP_MAN + MAN + AXIS

const BURN_MIN = 0.1

export function Chart({ result, width, view, policy, run, marks, focus, onSpan, onPickMark }: Props) {
  const h = result.history
  const G = gutterFor(width)
  const W = Math.max(120, width - G - 8)
  const x = (i: number) => G + xOf(view, W, i)
  const [hover, setHover] = useState<number | null>(null)
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null)
  const svg = useRef<SVGSVGElement>(null)

  // Cumulative budget: the worm.
  const worm = useMemo(() => {
    const { spent } = result
    const last = view.b - 1
    const full = view.a === 0 && view.b === h.total.length
    let lo = full ? 0 : spent[view.a]!
    let hi = Math.max(spent[last]!, lo + 0.002)
    if (full) hi = Math.max(1, hi * 1.06)
    else {
      const pad = (hi - lo) * 0.12
      lo = Math.max(0, lo - pad)
      hi += pad
    }
    const y = (v: number) => TOP_WORM + WORM - ((v - lo) / (hi - lo)) * WORM
    const pts: string[] = []
    for (let px = 0; px <= W; px += 1) {
      const i = Math.min(last, indexOf(view, W, px))
      pts.push(`${(G + px).toFixed(1)},${y(spent[i]!).toFixed(1)}`)
    }
    const step = niceStep((hi - lo) / 4)
    const yTicks: number[] = []
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) yTicks.push(v)
    return { path: `M${pts.join('L')}`, y, lo, hi, yTicks }
  }, [result, view, W, G, h.total.length])

  // Burn rate per bucket: the Manhattan.
  const man = useMemo(() => {
    const bucket = bucketFor(view, W)
    const budgetRatio = 1 - result.slo
    const bars: { i: number; burn: number }[] = []
    let max = 1
    for (let a = Math.floor(view.a / bucket) * bucket; a < view.b; a += bucket) {
      let e = 0
      let t = 0
      for (let k = Math.max(a, 0); k < Math.min(a + bucket, h.total.length); k++) {
        e += h.errors[k]!
        t += h.total[k]!
      }
      const burn = t > 0 ? e / t / budgetRatio : 0
      if (burn > max) max = burn
      bars.push({ i: a, burn })
    }
    const top = Math.max(100, 10 ** Math.ceil(Math.log10(max)))
    const y = (b: number) => TOP_MAN + MAN - (Math.log10(Math.max(b, BURN_MIN) / BURN_MIN) / Math.log10(top / BURN_MIN)) * MAN
    const decades: number[] = []
    for (let d = 1; d <= top; d *= 10) decades.push(d)
    return { bucket, bars, y, decades }
  }, [result, view, W, h])

  const guides = useMemo(() => {
    if (!policy) return []
    const seen = new Map<number, 'page' | 'ticket'>()
    for (const r of policy.rules) {
      const burn = threshold(r, result.slo) / (1 - result.slo)
      if (!seen.has(burn) || r.severity === 'page') seen.set(burn, r.severity)
    }
    return [...seen].map(([burn, severity]) => ({ burn, severity }))
  }, [policy, result.slo])

  const bands = useMemo(() => {
    const rows: number[] = []
    return marks
      .map((m) => ({ m, a: indexAt(h, m.start), b: indexAt(h, m.end) }))
      .filter(({ a, b }) => b > view.a && a < view.b)
      .sort((p, q) => p.a - q.a)
      .map(({ m, a, b }) => {
        const x0 = x(Math.max(a, view.a))
        const x1 = Math.max(x0 + 3, x(Math.min(b, view.b)))
        const label = m.label.length > 26 ? `${m.label.slice(0, 25)}…` : m.label
        const w = label.length * 6.4 + 18
        let row = rows.findIndex((end) => end < x0)
        if (row === -1 && rows.length < 2) row = rows.length
        if (row !== -1) rows[row] = Math.min(x0 + w, G + W + 200)
        return { m, x0, x1, label, row }
      })
  }, [marks, view, W, G, h])

  const tickList = ticks(h, view, W)

  function local(e: PointerEvent): number {
    const r = svg.current!.getBoundingClientRect()
    return Math.max(0, Math.min(W, e.clientX - r.left - G))
  }

  function down(e: PointerEvent<SVGRectElement>) {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = local(e)
    setDrag({ from: p, to: p })
  }

  function move(e: PointerEvent<SVGRectElement>) {
    const p = local(e)
    setHover(Math.min(view.b - 1, indexOf(view, W, p)))
    if (drag) setDrag({ ...drag, to: p })
  }

  function up(e: PointerEvent<SVGRectElement>) {
    if (!drag) return
    const lo = Math.min(drag.from, drag.to)
    const hi = Math.max(drag.from, drag.to)
    setDrag(null)
    if (hi - lo >= 4) {
      onSpan(indexOf(view, W, lo), indexOf(view, W, hi))
      return
    }
    const px = local(e) + G
    const hit = bands.find((b) => px >= b.x0 - 2 && px <= b.x1 + 2)
    if (hit) onPickMark(hit.m.id)
  }

  const episodes = run?.episodes.filter((ep) => ep.end > view.a && ep.start < view.b) ?? []
  const hoverBurn = hover === null ? null : man.bars.find((b) => hover >= b.i && hover < b.i + man.bucket)?.burn ?? 0

  return (
    <figure className="chart" aria-label="Error budget spent over the history, with burn rate below">
      <div className="chart-readout" aria-live="off" style={{ paddingLeft: G }}>
        {hover === null ? (
          <span className="readout-hint">Drag across the chart to mark an incident or zoom in.</span>
        ) : (
          <>
            <span className="readout-time">{stamp(h.start + hover * 60000)}</span>
            <span>
              Budget spent <b>{pct(result.spent[hover]!)}</b>
            </span>
            <span>
              Burn <b>{burnText(hoverBurn ?? 0)}</b>
              <span className="readout-unit"> over {man.bucket < 60 ? `${man.bucket}m` : `${man.bucket / 60}h`}</span>
            </span>
          </>
        )}
      </div>
      <svg ref={svg} width={width} height={HEIGHT} className="chart-svg" role="img" aria-label={`Budget spent reaches ${pct(result.spent[view.b - 1]!)} by the end of the view`}>
        <defs>
          <pattern id="quiet-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="var(--quiet-wash)" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--rule-2)" strokeWidth="1.5" />
          </pattern>
          <clipPath id="plot-clip">
            <rect x={G} y={0} width={W} height={HEIGHT} />
          </clipPath>
        </defs>

        {/* Gutter titles; on narrow screens the words stack clear of the ticks. */}
        <GutterTitle x={0} y={TOP_WORM + (G < 120 ? 26 : 12)} title="Budget spent" sub={`of ${result.periodDays} days`} narrow={G < 120} />
        <GutterTitle x={0} y={TOP_MAN + 12} title="Burn rate" sub="log scale" narrow={G < 120} />

        {/* Incident bands across both plots */}
        <g clipPath="url(#plot-clip)">
          {bands.map(({ m, x0, x1 }) => (
            <rect
              key={m.id}
              x={x0}
              y={TOP_WORM}
              width={x1 - x0}
              height={TOP_MAN + MAN - TOP_WORM}
              className={`band band-${m.expect}${focus === m.id ? ' is-focus' : ''}`}
              fill={m.expect === 'quiet' ? 'url(#quiet-hatch)' : undefined}
            />
          ))}
        </g>
        {bands.map(({ m, x0, label, row }) =>
          row === -1 ? null : (
            <g key={m.id} className={`band-label band-label-${m.expect}${focus === m.id ? ' is-focus' : ''}`} transform={`translate(${x0},${4 + row * 18})`}>
              <rect className="band-key" x={0} y={3} width={8} height={8} />
              <text x={12} y={11}>
                {label}
              </text>
            </g>
          ),
        )}

        {/* Worm grid */}
        {worm.yTicks.map((v) => (
          <g key={v}>
            <line x1={G} x2={G + W} y1={worm.y(v)} y2={worm.y(v)} className={v === 1 ? 'tape-end' : 'grid'} />
            <text x={G - 8} y={worm.y(v) + 4} className="tick" textAnchor="end">
              {pct(v, v < 0.1 && worm.hi - worm.lo < 0.05 ? 1 : 0)}
            </text>
          </g>
        ))}
        {worm.lo < 1 && worm.hi >= 1 && (
          <text x={G + 6} y={worm.y(1) + 15} className="tape-label">
            End of the {result.periodDays}-day budget
          </text>
        )}
        {worm.hi > 1 && <rect x={G} y={TOP_WORM} width={W} height={Math.max(0, worm.y(1) - TOP_WORM)} className="overflow" />}

        <path d={worm.path} className="worm" clipPath="url(#plot-clip)" />

        {/* Manhattan */}
        <line x1={G} x2={G + W} y1={TOP_MAN + MAN} y2={TOP_MAN + MAN} className="baseline" />
        {man.decades.map((d) => (
          <g key={d}>
            <line x1={G} x2={G + W} y1={man.y(d)} y2={man.y(d)} className="grid" />
            <text x={G - 8} y={man.y(d) + 4} className="tick" textAnchor="end">
              {d}x
            </text>
          </g>
        ))}
        <g clipPath="url(#plot-clip)">
          {man.bars.map((b) => {
            const x0 = x(b.i)
            const bw = Math.max(1, x(b.i + man.bucket) - x0 - (man.bucket > 1 || W / (view.b - view.a) > 4 ? 1 : 0))
            const top = man.y(b.burn)
            return b.burn > BURN_MIN ? <rect key={b.i} x={x0} y={top} width={bw} height={TOP_MAN + MAN - top} className="bar" /> : null
          })}
          {guides
            .sort((p, q) => q.burn - p.burn)
            .map((g, k) => (
              <g key={g.burn} className={`guide guide-${g.severity}`}>
                <line x1={G} x2={G + W} y1={man.y(g.burn)} y2={man.y(g.burn)} />
                {/* Labels step left so close thresholds never overprint. */}
                <text x={G + W - 4 - k * 84} y={man.y(g.burn) - 4} textAnchor="end">
                  {burnText(g.burn)} {g.severity}
                </text>
              </g>
            ))}
        </g>

        {/* Wickets: where the selected policy alerted */}
        <g clipPath="url(#plot-clip)">
          {episodes.map((ep) => {
            const i = Math.max(ep.start, view.a)
            const cx = x(i)
            const cy = worm.y(result.spent[i]!)
            return ep.severity === 'page' ? (
              <g key={`${ep.severity}-${ep.start}`} className="wicket">
                <line x1={cx} x2={cx} y1={cy} y2={TOP_WORM + WORM} />
                <circle cx={cx} cy={cy} r={5} />
              </g>
            ) : (
              <circle key={`${ep.severity}-${ep.start}`} cx={cx} cy={cy} r={4.5} className="ticket-mark" />
            )
          })}
        </g>

        {/* Time axis */}
        {tickList.map((t) => (
          <g key={t.i}>
            <line x1={x(t.i)} x2={x(t.i)} y1={TOP_WORM} y2={TOP_MAN + MAN + 4} className={t.major ? 'grid-day' : 'grid-v'} />
            <text x={x(t.i) + 3} y={HEIGHT - 6} className={t.major ? 'tick tick-day' : 'tick'}>
              {t.label}
            </text>
          </g>
        ))}

        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={TOP_WORM} y2={TOP_MAN + MAN} className="hover-line" />}
        {drag && Math.abs(drag.to - drag.from) >= 2 && (
          <rect x={G + Math.min(drag.from, drag.to)} y={TOP_WORM} width={Math.abs(drag.to - drag.from)} height={TOP_MAN + MAN - TOP_WORM} className="brush" />
        )}

        <rect
          x={G}
          y={TOP_WORM}
          width={W}
          height={TOP_MAN + MAN - TOP_WORM}
          className="hit"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={() => !drag && setHover(null)}
        />
      </svg>
    </figure>
  )
}

function GutterTitle({ x, y, title, sub, narrow }: { x: number; y: number; title: string; sub: string; narrow: boolean }) {
  const lines = narrow ? title.split(' ') : [title]
  return (
    <text x={x} y={y}>
      {lines.map((l, i) => (
        <tspan key={l} x={x} dy={i ? 15 : 0} className="axis-title">
          {l}
        </tspan>
      ))}
      {!narrow && (
        <tspan x={x} dy={16} className="axis-sub">
          {sub}
        </tspan>
      )}
    </text>
  )
}

function niceStep(raw: number): number {
  const p = 10 ** Math.floor(Math.log10(raw))
  const f = raw / p
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p
}

