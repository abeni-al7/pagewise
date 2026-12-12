import { indexAt, type History, type Mark, type PolicyScore } from '@pagewise/core'
import { xOf, type View } from '../lib/axis.ts'
import { gutterFor } from './Chart.tsx'

interface Props {
  scores: PolicyScore[]
  width: number
  view: View
  selected: string
  marks: Mark[]
  focus: string | null
  history: History
  onSelect: (id: string) => void
}

const ROW = 30

/** One strip per policy, on the chart's time axis: when it paged, when it ticketed. */
export function Lanes({ scores, width, view, selected, marks, focus, history, onSelect }: Props) {
  const W = Math.max(120, width - gutterFor(width) - 8)
  const x = (i: number) => xOf(view, W, i)
  const focusMark = marks.find((m) => m.id === focus)
  const fa = focusMark ? Math.max(view.a, indexAt(history, focusMark.start)) : 0
  const fb = focusMark ? Math.min(view.b, indexAt(history, focusMark.end)) : 0
  return (
    <div className="lanes" role="list" aria-label="When each policy alerted" style={{ ["--lane-gutter" as string]: `${gutterFor(width)}px` }}>
      {scores.map((s) => {
        const on = s.policy.id === selected
        const eps = s.run.episodes.filter((e) => e.end > view.a && e.start < view.b)
        const noisy = new Set(s.noisy.map((e) => e.start))
        return (
          <div key={s.policy.id} role="listitem" className={`lane${on ? ' is-on' : ''}`}>
            <button type="button" className="lane-name" aria-pressed={on} onClick={() => onSelect(s.policy.id)}>
              {s.policy.name}
            </button>
            <svg width={W} height={ROW} className="lane-strip" aria-hidden="true">
              {focusMark && (
                <rect
                  x={x(fa)}
                  width={Math.max(2, x(fb) - x(fa))}
                  y={0}
                  height={ROW}
                  className={`lane-focus lane-focus-${focusMark.expect}`}
                />
              )}
              <line x1={0} x2={W} y1={ROW / 2} y2={ROW / 2} className="lane-rule" />
              {eps.map((e) => {
                const x0 = x(Math.max(e.start, view.a))
                const w = Math.max(2, x(Math.min(e.end, view.b)) - x0)
                return e.severity === 'page' ? (
                  <rect key={`p${e.start}`} x={x0} y={5} width={w} height={ROW - 10} className={`ep-page${noisy.has(e.start) ? ' is-noisy' : ''}`} />
                ) : (
                  <rect key={`t${e.start}`} x={x0} y={ROW / 2 - 2} width={w} height={4} className="ep-ticket" />
                )
              })}
            </svg>
          </div>
        )
      })}
    </div>
  )
}
