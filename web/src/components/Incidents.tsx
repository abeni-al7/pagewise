import type { MarkScore, PolicyScore } from '@pagewise/core'
import { mins, pct } from '../lib/format.ts'
import { Expectation } from './Marks.tsx'

export type Verdict = 'good' | 'bad' | 'neutral'

export function outcomeOf(m: MarkScore): { text: string; verdict: Verdict } {
  const { expect } = m.mark
  if (expect === 'page') {
    if (m.outcome === 'paged') return { text: m.pages > 1 ? `Caught, ${m.pages} pages` : 'Caught', verdict: m.pages > 1 ? 'neutral' : 'good' }
    if (m.outcome === 'ticketed') return { text: 'Ticket only', verdict: 'bad' }
    return { text: 'Missed', verdict: 'bad' }
  }
  if (expect === 'ticket') {
    if (m.outcome === 'ticketed') return { text: 'Ticketed', verdict: 'good' }
    if (m.outcome === 'paged') return { text: 'Paged, a ticket was enough', verdict: 'neutral' }
    return { text: 'Missed', verdict: 'bad' }
  }
  if (m.outcome === 'paged') return { text: m.pages > 1 ? `${m.pages} noisy pages` : 'Noisy page', verdict: 'bad' }
  if (m.outcome === 'ticketed') return { text: 'Ticket only', verdict: 'neutral' }
  return { text: 'Stayed quiet', verdict: 'good' }
}

interface Props {
  score: PolicyScore
  numbers: Map<string, number>
  focus: string | null
  onFocus: (id: string) => void
}

/** The selected policy's innings, incident by incident. */
export function Incidents({ score, numbers, focus, onFocus }: Props) {
  if (!score.marks.length) {
    return (
      <p className="empty-note">
        No incidents marked yet. Drag across the chart where something went wrong, then say whether it should page, open a ticket or stay quiet.
      </p>
    )
  }
  return (
    <>
    <table className="incidents">
      <caption className="visually-hidden">How {score.policy.name} handled each incident</caption>
      <thead>
        <tr>
          <th scope="col" className="num th-no">
            No.
          </th>
          <th scope="col" className="th-name">
            Incident
          </th>
          <th scope="col">Expected</th>
          <th scope="col">Outcome</th>
          <th scope="col" className="num">
            First alert after
          </th>
          <th scope="col" className="num">
            Budget before
          </th>
          <th scope="col" className="num">
            Reset
          </th>
        </tr>
      </thead>
      <tbody>
        {score.marks.map((m) => {
          const o = outcomeOf(m)
          const on = focus === m.mark.id
          return (
            <tr key={m.mark.id} className={on ? 'is-on' : undefined}>
              <td className="num rank">{numbers.get(m.mark.id)}</td>
              <th scope="row" className="name">
                <button type="button" aria-pressed={on} onClick={() => onFocus(m.mark.id)}>
                  {m.mark.label}
                </button>
              </th>
              <td>
                <Expectation expect={m.mark.expect} />
              </td>
              <td>
                <span className={`outcome outcome-${o.verdict}`}>{o.text}</span>
              </td>
              <td className="num">{mins(m.delay)}</td>
              <td className="num">{pct(m.budgetBefore)}</td>
              <td className="num">{mins(m.reset)}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
    <ol className="score-blocks" aria-label={`How ${score.policy.name} handled each incident`}>
      {score.marks.map((m) => {
        const o = outcomeOf(m)
        const on = focus === m.mark.id
        return (
          <li key={m.mark.id} className={on ? 'is-on' : undefined}>
            <button type="button" className="block-name" aria-pressed={on} onClick={() => onFocus(m.mark.id)}>
              <span className="rank">{numbers.get(m.mark.id)}</span> {m.mark.label}
            </button>
            <dl>
              <div>
                <dt>Expected</dt>
                <dd>
                  <Expectation expect={m.mark.expect} />
                </dd>
              </div>
              <div className="wide">
                <dt>Outcome</dt>
                <dd className={`outcome outcome-${o.verdict}`}>{o.text}</dd>
              </div>
              <div>
                <dt>First alert after</dt>
                <dd>{mins(m.delay)}</dd>
              </div>
              <div>
                <dt>Budget before</dt>
                <dd>{pct(m.budgetBefore)}</dd>
              </div>
              <div>
                <dt>Reset</dt>
                <dd>{mins(m.reset)}</dd>
              </div>
            </dl>
          </li>
        )
      })}
    </ol>
    </>
  )
}
