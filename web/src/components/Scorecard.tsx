import { useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { PolicyScore } from '@pagewise/core'
import { mins, pct } from '../lib/format.ts'

type Key = 'rank' | 'caught' | 'noisy' | 'loud' | 'delay' | 'budget' | 'reset' | 'pages' | 'tickets'

interface Column {
  key: Key
  label: string
  title: string
  value: (s: PolicyScore) => number
}

/** Each figure as the scorecard prints it, shared by the table and the phone layout. */
function cells(s: PolicyScore): Record<Exclude<Key, 'rank'>, { text: string; tone?: 'red' }> {
  return {
    caught: { text: `${s.caught} of ${s.shouldPage}`, tone: s.missed ? 'red' : undefined },
    noisy: { text: String(s.noisy.length), tone: s.noisy.length ? 'red' : undefined },
    loud: { text: String(s.loud) },
    delay: { text: mins(s.medianDelay) },
    budget: { text: s.shouldPage ? pct(s.worstBudget) : '–' },
    reset: { text: mins(s.medianReset) },
    pages: { text: String(s.pages) },
    tickets: { text: String(s.tickets) },
  }
}

const COLUMNS: Column[] = [
  { key: 'caught', label: 'Caught', title: 'Incidents that should page and did', value: (s) => s.missed },
  { key: 'noisy', label: 'Noisy pages', title: 'Pages outside any incident, or during one marked quiet', value: (s) => s.noisy.length },
  { key: 'loud', label: 'Paged a ticket', title: 'Pages for incidents marked ticket', value: (s) => s.loud },
  { key: 'delay', label: 'Time to page', title: 'Median minutes from the start of an incident to the page', value: (s) => s.medianDelay ?? Infinity },
  { key: 'budget', label: 'Budget at page', title: 'Most of the budget any page incident spent before its page, or before it ended if missed', value: (s) => s.worstBudget },
  { key: 'reset', label: 'Reset', title: 'Median minutes the page kept firing after an incident ended', value: (s) => s.medianReset ?? Infinity },
  { key: 'pages', label: 'Pages', title: 'Separate pages over the whole history', value: (s) => s.pages },
  { key: 'tickets', label: 'Tickets', title: 'Separate tickets over the whole history', value: (s) => s.tickets },
]

interface Props {
  scores: PolicyScore[] // already ranked
  selected: string
  onSelect: (id: string) => void
}

export function Scorecard({ scores, selected, onSelect }: Props) {
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: 'rank', dir: 1 })
  const rank = new Map(scores.map((s, i) => [s.policy.id, i + 1]))
  const col = COLUMNS.find((c) => c.key === sort.key)
  const rows = col ? [...scores].sort((a, b) => (col.value(a) - col.value(b)) * sort.dir || rank.get(a.policy.id)! - rank.get(b.policy.id)!) : scores

  function header(key: Key, label: string, title: string) {
    const on = sort.key === key
    return (
      <th key={key} scope="col" aria-sort={on ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'} title={title}>
        <button type="button" onClick={() => setSort(on ? { key, dir: sort.dir === 1 ? -1 : 1 } : { key, dir: 1 })}>
          {label}
          <span className="sort-icon" aria-hidden="true">
            {on ? sort.dir === 1 ? <ArrowUp size={13} /> : <ArrowDown size={13} /> : null}
          </span>
        </button>
      </th>
    )
  }

  return (
    <>
      <table className="scorecard">
        <caption className="visually-hidden">Scorecard: how each policy handled the marked incidents</caption>
        <colgroup>
          <col className="c-rank" />
          <col />
          {COLUMNS.map((c) => (
            <col key={c.key} className="c-num" />
          ))}
        </colgroup>
        <thead>
          <tr>
            {header('rank', 'Rank', 'Fewest missed incidents first, then fewest noisy pages, then least budget spent before paging')}
            <th scope="col" className="th-name">
              Policy
            </th>
            {COLUMNS.map((c) => header(c.key, c.label, c.title))}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            const on = s.policy.id === selected
            const c = cells(s)
            return (
              <tr key={s.policy.id} className={on ? 'is-on' : undefined} onClick={() => onSelect(s.policy.id)}>
                <td className="num rank">{rank.get(s.policy.id)}</td>
                <th scope="row" className="name" title={s.policy.name}>
                  <button type="button" aria-pressed={on} onClick={() => onSelect(s.policy.id)}>
                    {s.policy.name}
                  </button>
                </th>
                {COLUMNS.map((col) => {
                  const cell = c[col.key as Exclude<Key, 'rank'>]
                  return (
                    <td key={col.key} className={`num${cell.tone === 'red' ? ' ink-red' : ''}`}>
                      {cell.text}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
      {/* Phones: each policy as a ruled block of the same figures, nothing hidden. */}
      <ol className="score-blocks" aria-label="Scorecard">
        {scores.map((s, i) => {
          const on = s.policy.id === selected
          const c = cells(s)
          return (
            <li key={s.policy.id} className={on ? 'is-on' : undefined}>
              <button type="button" className="block-name" aria-pressed={on} onClick={() => onSelect(s.policy.id)}>
                <span className="rank">{i + 1}</span> {s.policy.name}
              </button>
              <dl>
                {COLUMNS.map((col) => {
                  const cell = c[col.key as Exclude<Key, 'rank'>]
                  return (
                    <div key={col.key}>
                      <dt>{col.label}</dt>
                      <dd className={cell.tone === 'red' ? 'ink-red' : undefined}>{cell.text}</dd>
                    </div>
                  )
                })}
              </dl>
            </li>
          )
        })}
      </ol>
    </>
  )
}
