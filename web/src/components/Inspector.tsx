import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, Copy, Download, Plus, Trash2, X } from 'lucide-react'
import {
  checkPolicy,
  duration,
  parseDuration,
  PolicyError,
  prometheusRules,
  type Backtest,
  type Expect,
  type Mark,
  type Policy,
  type Rule,
} from '@pagewise/core'
import { citations } from '../lib/explain.ts'
import { mins, pct, stamp } from '../lib/format.ts'
import { outcomeOf } from './Incidents.tsx'
import { EXPECT_TEXT, Expectation } from './Marks.tsx'

export function Panel({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [title])
  return (
    <section className="panel" aria-label={typeof title === 'string' ? title : undefined} ref={ref} tabIndex={-1}>
      <header className="panel-head">
        <h2>{title}</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close panel">
          <X size={18} />
        </button>
      </header>
      <div className="panel-body">{children}</div>
    </section>
  )
}

const toInput = (t: number) => new Date(t).toISOString().slice(0, 16)
const fromInput = (v: string) => Date.parse(`${v}:00Z`)

function ExpectPicker({ value, onChange, name }: { value: Expect; onChange: (e: Expect) => void; name: string }) {
  return (
    <fieldset className="segmented" aria-label="Expected response">
      {(['page', 'ticket', 'quiet'] as const).map((e) => (
        <label key={e} className={value === e ? 'is-on' : undefined}>
          <input type="radio" name={name} value={e} checked={value === e} onChange={() => onChange(e)} />
          <span className={`expect-key expect-${e}`} aria-hidden="true" />
          {EXPECT_TEXT[e]}
        </label>
      ))}
    </fieldset>
  )
}

interface SpanProps {
  start: number
  end: number
  bounds: { start: number; end: number }
  count: number
  onAdd: (m: Omit<Mark, 'id'>) => void
  onZoom: (start: number, end: number) => void
  onClose: () => void
}

/** A span dragged on the chart, or typed in: mark it or zoom to it. */
export function NewIncident({ start, end, bounds, count, onAdd, onZoom, onClose }: SpanProps) {
  const [label, setLabel] = useState(`Incident ${count + 1}`)
  const [expect, setExpect] = useState<Expect>('page')
  const [a, setA] = useState(toInput(start))
  const [b, setB] = useState(toInput(end))
  useEffect(() => {
    setA(toInput(start))
    setB(toInput(end))
  }, [start, end])
  const s = fromInput(a)
  const e = fromInput(b)
  const error =
    !label.trim()
      ? 'Give the incident a name.'
      : Number.isNaN(s) || Number.isNaN(e)
        ? 'Enter a start and an end.'
        : e <= s
          ? 'The end must come after the start.'
          : s < bounds.start || e > bounds.end
            ? 'The incident must fall inside the history.'
            : null
  return (
    <Panel title="New incident" onClose={onClose}>
      <form
        className="form"
        onSubmit={(ev) => {
          ev.preventDefault()
          if (!error) onAdd({ label: label.trim().slice(0, 80), expect, start: s, end: e })
        }}
      >
        <label className="field">
          <span>Name</span>
          <input value={label} maxLength={80} onChange={(ev) => setLabel(ev.target.value)} />
        </label>
        <div className="field">
          <span>Should it</span>
          <ExpectPicker value={expect} onChange={setExpect} name="new-expect" />
        </div>
        <div className="field-pair">
          <label className="field">
            <span>Start (UTC)</span>
            <input type="datetime-local" value={a} onChange={(ev) => setA(ev.target.value)} />
          </label>
          <label className="field">
            <span>End (UTC)</span>
            <input type="datetime-local" value={b} onChange={(ev) => setB(ev.target.value)} />
          </label>
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="submit" className="button primary" disabled={!!error}>
            <Plus size={16} aria-hidden="true" /> Add incident
          </button>
          <button type="button" className="button" disabled={!!error} onClick={() => onZoom(s, e)}>
            Zoom to this span
          </button>
        </div>
      </form>
    </Panel>
  )
}

interface IncidentProps {
  mark: Mark
  result: Backtest
  onChange: (m: Mark) => void
  onDelete: () => void
  onClose: () => void
  readOnly: boolean
}

export function IncidentPanel({ mark, result, onChange, onDelete, onClose, readOnly }: IncidentProps) {
  const spentDuring = useMemo(() => {
    const h = result.history
    const a = Math.max(0, Math.round((mark.start - h.start) / 60000))
    const b = Math.min(h.total.length, Math.round((mark.end - h.start) / 60000))
    let e = 0
    for (let i = a; i < b; i++) e += h.errors[i]!
    return result.budget > 0 ? e / result.budget : 0
  }, [mark, result])
  return (
    <Panel title={mark.label} onClose={onClose}>
      <dl className="facts">
        <div>
          <dt>From</dt>
          <dd>{stamp(mark.start)}</dd>
        </div>
        <div>
          <dt>Lasted</dt>
          <dd>{mins((mark.end - mark.start) / 60000)}</dd>
        </div>
        <div>
          <dt>Budget spent</dt>
          <dd>{pct(spentDuring)}</dd>
        </div>
      </dl>
      {readOnly ? (
        <p className="field-line">
          Expected: <Expectation expect={mark.expect} />
        </p>
      ) : (
        <div className="form">
          <label className="field">
            <span>Name</span>
            <input value={mark.label} maxLength={80} onChange={(e) => onChange({ ...mark, label: e.target.value || ' ' })} />
          </label>
          <div className="field">
            <span>Should it</span>
            <ExpectPicker value={mark.expect} onChange={(expect) => onChange({ ...mark, expect })} name={`expect-${mark.id}`} />
          </div>
        </div>
      )}
      <h3 className="panel-sub">Every policy on this incident</h3>
      <table className="mini">
        <thead>
          <tr>
            <th scope="col">Policy</th>
            <th scope="col">Outcome</th>
            <th scope="col" className="num">
              After
            </th>
            <th scope="col" className="num">
              Budget
            </th>
          </tr>
        </thead>
        <tbody>
          {result.scores.map((s) => {
            const m = s.marks.find((x) => x.mark.id === mark.id)
            if (!m) return null
            const o = outcomeOf(m)
            return (
              <tr key={s.policy.id}>
                <th scope="row">{s.policy.name}</th>
                <td>
                  <span className={`outcome outcome-${o.verdict}`}>{o.text}</span>
                </td>
                <td className="num">{mins(m.delay)}</td>
                <td className="num">{pct(m.budgetBefore)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!readOnly && (
        <div className="actions">
          <button type="button" className="button danger" onClick={onDelete}>
            <Trash2 size={16} aria-hidden="true" /> Remove incident
          </button>
        </div>
      )}
    </Panel>
  )
}

interface RuleDraft {
  severity: Rule['severity']
  unit: 'burn' | 'ratio'
  value: string
  long: string
  short: string
  hold: string
}

const draftOf = (r: Rule): RuleDraft => ({
  severity: r.severity,
  unit: r.ratio !== undefined ? 'ratio' : 'burn',
  value: r.ratio !== undefined ? String(Number((r.ratio * 100).toPrecision(6))) : String(r.burn),
  long: duration(r.long),
  short: r.short ? duration(r.short) : '',
  hold: r.hold ? duration(r.hold) : '',
})

function ruleOf(d: RuleDraft): Rule {
  const v = Number(d.value)
  if (!d.value.trim() || !Number.isFinite(v)) throw new PolicyError('Each rule needs a number to fire above.')
  const rule: Rule = {
    severity: d.severity,
    long: parseDuration(d.long),
    short: d.short.trim() ? parseDuration(d.short) : 0,
    hold: d.hold.trim() ? parseDuration(d.hold) : 0,
  }
  if (d.unit === 'ratio') rule.ratio = v / 100
  else rule.burn = v
  return rule
}

type Field = 'value' | 'long' | 'short' | 'hold'

/** The first thing wrong with one rule, named by its field, or null. */
function problemOf(d: RuleDraft): { field: Field; message: string } | null {
  const v = Number(d.value)
  if (!d.value.trim() || !Number.isFinite(v) || v <= 0) return { field: 'value', message: 'Enter a number above zero to fire above.' }
  if (d.unit === 'burn' && v > 1000) return { field: 'value', message: 'A burn factor is at most 1000.' }
  if (d.unit === 'ratio' && v > 100) return { field: 'value', message: 'An error ratio is at most 100%.' }
  const dur = (field: Field, text: string, optional: boolean): number | { field: Field; message: string } => {
    if (optional && !text.trim()) return 0
    try {
      return parseDuration(text)
    } catch {
      return { field, message: `"${text}" is not a duration like 5m, 1h or 3d.` }
    }
  }
  const long = dur('long', d.long, false)
  if (typeof long !== 'number') return long
  if (long < 1) return { field: 'long', message: 'The long window must be at least 1m.' }
  const short = dur('short', d.short, true)
  if (typeof short !== 'number') return short
  if (short >= long) return { field: 'short', message: 'The short window must be shorter than the long one.' }
  const hold = dur('hold', d.hold, true)
  if (typeof hold !== 'number') return hold
  return null
}

interface PolicyProps {
  policy: Policy
  editable: boolean
  canCopy: boolean
  onChange: (p: Policy) => void
  onCopy: () => void
  onDelete: () => void
  onClose: () => void
}

export function PolicyPanel({ policy, editable, canCopy, onChange, onCopy, onDelete, onClose }: PolicyProps) {
  const [name, setName] = useState(policy.name)
  const [drafts, setDrafts] = useState(() => policy.rules.map(draftOf))
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    setName(policy.name)
    setDrafts(policy.rules.map(draftOf))
    setError(null)
    // Reset only when another policy is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [policy.id])

  function apply(nextDrafts: RuleDraft[], nextName = name) {
    setDrafts(nextDrafts)
    setName(nextName)
    if (nextDrafts.some((d) => problemOf(d))) {
      setError(null)
      return
    }
    try {
      const next: Policy = { ...policy, name: nextName.trim().slice(0, 60) || 'Custom', rules: nextDrafts.map(ruleOf) }
      checkPolicy(next)
      setError(null)
      onChange(next)
    } catch (e) {
      setError(e instanceof PolicyError ? e.message : 'This rule is not valid yet.')
    }
  }

  const set = (i: number, patch: Partial<RuleDraft>) => apply(drafts.map((d, k) => (k === i ? { ...d, ...patch } : d)))

  return (
    <Panel title={policy.name} onClose={onClose}>
      {editable && (
        <label className="field">
          <span>Name</span>
          <input value={name} maxLength={60} onChange={(e) => apply(drafts, e.target.value)} />
        </label>
      )}
      {editable ? (
        <ol className="rule-list">
          {drafts.map((d, i) => {
            const problem = problemOf(d)
            const bad = (f: Field) => (problem?.field === f ? { 'aria-invalid': true, 'aria-describedby': `rule-${i}-error` } : {})
            return (
            <li key={i} className="rule-edit">
              <div className="rule-top">
                <select aria-label={`Rule ${i + 1} alert`} value={d.severity} onChange={(e) => set(i, { severity: e.target.value as Rule['severity'] })}>
                  <option value="page">Page</option>
                  <option value="ticket">Ticket</option>
                </select>
                <span className="rule-word">above</span>
                <input aria-label={`Rule ${i + 1} threshold`} className="rule-value" inputMode="decimal" value={d.value} onChange={(e) => set(i, { value: e.target.value })} {...bad('value')} />
                <select aria-label={`Rule ${i + 1} unit`} value={d.unit} onChange={(e) => set(i, { unit: e.target.value as RuleDraft['unit'] })}>
                  <option value="burn">x burn</option>
                  <option value="ratio">% errors</option>
                </select>
                <button type="button" className="icon-button" aria-label={`Remove rule ${i + 1}`} disabled={drafts.length === 1} onClick={() => apply(drafts.filter((_, k) => k !== i))}>
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="rule-windows">
                <label>
                  <span>Long</span>
                  <input aria-label={`Rule ${i + 1} long window`} value={d.long} onChange={(e) => set(i, { long: e.target.value })} {...bad('long')} />
                </label>
                <label>
                  <span>Short</span>
                  <input aria-label={`Rule ${i + 1} short window`} placeholder="none" value={d.short} onChange={(e) => set(i, { short: e.target.value })} {...bad('short')} />
                </label>
                <label>
                  <span>For</span>
                  <input aria-label={`Rule ${i + 1} hold`} placeholder="0m" value={d.hold} onChange={(e) => set(i, { hold: e.target.value })} {...bad('hold')} />
                </label>
              </div>
              {problem && (
                <p className="rule-error" id={`rule-${i}-error`} role="alert">
                  {problem.message}
                </p>
              )}
            </li>
            )
          })}
        </ol>
      ) : (
        <table className="mini rules">
          <thead>
            <tr>
              <th scope="col">Alert</th>
              <th scope="col" className="num">
                Fires above
              </th>
              <th scope="col" className="num">
                Long
              </th>
              <th scope="col" className="num">
                Short
              </th>
              <th scope="col" className="num">
                For
              </th>
            </tr>
          </thead>
          <tbody>
            {drafts.map((d, i) => (
              <tr key={i}>
                <td>{d.severity === 'page' ? 'Page' : 'Ticket'}</td>
                <td className="num">{d.unit === 'burn' ? `${d.value}x burn` : `${d.value}% errors`}</td>
                <td className="num">{d.long}</td>
                <td className="num">{d.short || '–'}</td>
                <td className="num">{d.hold || '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <p className="panel-note">Windows are Prometheus durations such as 5m, 1h or 3d. A rule fires when both windows are above the threshold, after holding for the time in For.</p>
      <div className="actions">
        {editable ? (
          <>
            <button type="button" className="button" disabled={drafts.length >= 8} onClick={() => apply([...drafts, { severity: 'page', unit: 'burn', value: '14.4', long: '1h', short: '5m', hold: '' }])}>
              <Plus size={16} aria-hidden="true" /> Add rule
            </button>
            <button type="button" className="button danger" onClick={onDelete}>
              <Trash2 size={16} aria-hidden="true" /> Remove policy
            </button>
          </>
        ) : (
          <button type="button" className="button primary" disabled={!canCopy} onClick={onCopy}>
            Tune a copy
          </button>
        )}
      </div>
      {!editable && !canCopy && <p className="panel-note">Six policies is the most one comparison holds; remove a custom one first.</p>}
    </Panel>
  )
}

interface ExportProps {
  policy: Policy
  slo: number
  defaultService: string
  onClose: () => void
}

export function ExportPanel({ policy, slo, defaultService, onClose }: ExportProps) {
  const [service, setService] = useState(defaultService)
  const [errors, setErrors] = useState(`http_requests_total{job="${defaultService}",code=~"5.."}`)
  const [total, setTotal] = useState(`http_requests_total{job="${defaultService}"}`)
  const [copied, setCopied] = useState(false)
  let yaml = ''
  let problem: string | null = null
  try {
    yaml = prometheusRules(policy, slo, { service, errors, total })
  } catch (e) {
    problem = e instanceof Error ? e.message : 'These rules cannot be written.'
  }
  async function copy() {
    await navigator.clipboard.writeText(yaml)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }
  function download() {
    const url = URL.createObjectURL(new Blob([yaml], { type: 'text/yaml' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${service}-slo-alerts.yaml`
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <Panel title="Export rules" onClose={onClose}>
      <p className="panel-lede">
        Prometheus rules for <b>{policy.name}</b>, exactly as backtested.
      </p>
      <div className="form">
        <label className="field">
          <span>Service</span>
          <input value={service} onChange={(e) => setService(e.target.value)} spellCheck={false} />
        </label>
        <label className="field">
          <span>Failed requests</span>
          <input className="code-input" value={errors} onChange={(e) => setErrors(e.target.value)} spellCheck={false} />
        </label>
        <label className="field">
          <span>All requests</span>
          <input className="code-input" value={total} onChange={(e) => setTotal(e.target.value)} spellCheck={false} />
        </label>
      </div>
      {problem ? (
        <p className="field-error" role="alert">
          {problem}
        </p>
      ) : (
        <pre className="yaml" tabIndex={0} aria-label="Generated rules">
          {yaml}
        </pre>
      )}
      <div className="actions">
        <button type="button" className="button primary" disabled={!!problem} onClick={copy}>
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied ? 'Copied' : 'Copy rules'}
        </button>
        <button type="button" className="button" disabled={!!problem} onClick={download}>
          <Download size={16} aria-hidden="true" /> Download .yaml
        </button>
      </div>
    </Panel>
  )
}

export function Cited({ text, policies, incidents, onPolicy, onIncident }: { text: string; policies: string[]; incidents: { id: string; label: string }[]; onPolicy: (i: number) => void; onIncident: (i: number) => void }) {
  return (
    <>
      {citations(text, policies.length, incidents.length).map((part, i) => {
        if (!part.ref) return <span key={i}>{part.text}</span>
        const { kind, n, known } = part.ref
        if (!known) {
          return (
            <span key={i} className="cite cite-unknown" title="Gemini cited something that is not on the scorecard">
              {part.text}
            </span>
          )
        }
        const label = kind === 'P' ? policies[n - 1]! : incidents[n - 1]!.label
        return (
          <button key={i} type="button" className="cite" title={label} onClick={() => (kind === 'P' ? onPolicy(n - 1) : onIncident(n - 1))}>
            {label}
          </button>
        )
      })}
    </>
  )
}
