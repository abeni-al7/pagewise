import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { Download, FileUp, Link2, Maximize2, ScrollText } from 'lucide-react'
import {
  backtest,
  BUILT_IN,
  checkout,
  customFrom,
  historyOf,
  HistoryError,
  indexAt,
  MINUTE,
  parseHistory,
  ranked,
  toShared,
  type History,
  type Mark,
  type Policy,
} from '@pagewise/core'
import { around, fullView, type View } from './lib/axis.ts'
import { mins, sloText, stamp } from './lib/format.ts'
import { load, sharedIdFromPath, type Shared } from './lib/share.ts'
import { Chart } from './components/Chart.tsx'
import { Lanes } from './components/Lanes.tsx'
import { Scorecard } from './components/Scorecard.tsx'
import { Incidents } from './components/Incidents.tsx'
import { ExportPanel, IncidentPanel, NewIncident, PolicyPanel } from './components/Inspector.tsx'
import { SharePanel } from './components/SharePanel.tsx'
import { ExplainPanel } from './components/ExplainPanel.tsx'
import { Logo } from './components/Marks.tsx'

type PanelState =
  | { kind: 'policy'; open?: boolean }
  | { kind: 'incident'; id: string }
  | { kind: 'new'; start: number; end: number }
  | { kind: 'export' }
  | { kind: 'share' }
  | { kind: 'explain' }

const MAX_POLICIES = 6
const SAMPLE = checkout()

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(900)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}

function serviceFrom(name: string): string {
  const s = name
    .toLowerCase()
    .replace(/\(.*?\)|\.(csv|json|txt)$/g, '')
    .replace(/\bapi\b/g, '')
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return /^[a-z]/.test(s) ? s.slice(0, 40) : 'api'
}

export function App() {
  const [history, setHistory] = useState<History>(SAMPLE.history)
  const [builtIn, setBuiltIn] = useState<string | null>('checkout')
  const [slo, setSlo] = useState(SAMPLE.slo)
  const [sloDraft, setSloDraft] = useState(String(SAMPLE.slo * 100))
  const [periodDays, setPeriodDays] = useState(SAMPLE.periodDays)
  const [marks, setMarks] = useState<Mark[]>(SAMPLE.marks)
  const [policies, setPolicies] = useState<Policy[]>(BUILT_IN)
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [selected, setSelected] = useState('workbook')
  const [focus, setFocus] = useState<string | null>(null)
  const [view, setView] = useState<View>(fullView(SAMPLE.history))
  const [panel, setPanel] = useState<PanelState>({ kind: 'policy' })
  const [loadError, setLoadError] = useState<string | null>(null)
  const [sharedFrom, setSharedFrom] = useState<Shared | null>(null)
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const [workRef, workWidth] = useWidth<HTMLDivElement>()
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 860px)').matches)
  useEffect(() => {
    const mq = matchMedia('(max-width: 860px)')
    const on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  const shown = useMemo(() => policies.filter((p) => !hidden.has(p.id)), [policies, hidden])
  const result = useMemo(() => backtest(history, shown, marks, slo, periodDays), [history, shown, marks, slo, periodDays])
  const scores = useMemo(() => ranked(result.scores), [result])
  const current = result.scores.find((s) => s.policy.id === selected) ?? scores[0]!
  const n = history.total.length
  // Incidents are numbered in time order, on the chart and in the tables alike.
  const numbers = useMemo(() => new Map([...marks].sort((a, b) => a.start - b.start).map((m, i) => [m.id, i + 1])), [marks])
  const zoomed = view.a > 0 || view.b < n

  const open = useCallback(
    (h: History, opts: { builtIn: string | null; marks: Mark[]; slo?: number; periodDays?: number; policies?: Policy[] }) => {
      setHistory(h)
      setBuiltIn(opts.builtIn)
      setMarks(opts.marks)
      if (opts.slo) {
        setSlo(opts.slo)
        setSloDraft(String(Number((opts.slo * 100).toFixed(3))))
      }
      if (opts.periodDays) setPeriodDays(opts.periodDays)
      if (opts.policies) {
        setPolicies(opts.policies)
        setSelected(opts.policies.find((p) => p.id === 'workbook')?.id ?? opts.policies[0]!.id)
      }
      setHidden(new Set())
      setFocus(null)
      setView(fullView(h))
      setPanel({ kind: 'policy' })
    },
    [],
  )

  // A shared link opens its scenario.
  useEffect(() => {
    const id = sharedIdFromPath(location.pathname)
    if (!id) return
    load(id)
      .then(({ scenario, expiresAt }) => {
        open(historyOf(scenario), { builtIn: scenario.builtIn ?? null, marks: scenario.marks, slo: scenario.slo, periodDays: scenario.periodDays, policies: scenario.policies })
        setSharedFrom({ id, expiresAt })
      })
      .catch((e: Error) => setLoadError(e.message))
  }, [open])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (panel.kind !== 'policy' || panel.open)) setPanel({ kind: 'policy' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel])

  async function readFile(file: File) {
    setLoadError(null)
    if (file.size > 60 * 1024 * 1024) {
      setLoadError('That file is over 60 MB. Export one point per minute with query_range, or trim the CSV.')
      return
    }
    try {
      const h = parseHistory(await file.text(), file.name)
      open(h, { builtIn: null, marks: [] })
      setSharedFrom(null)
    } catch (e) {
      setLoadError(e instanceof HistoryError ? e.message : 'That file could not be read as a history.')
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) void readFile(file)
  }

  function commitSlo(text: string) {
    const v = Number(text)
    if (v > 50 && v < 100) setSlo(Math.round(v * 1000) / 100000)
    else setSloDraft(String(Number((slo * 100).toFixed(3))))
  }

  const chartTop = useRef<HTMLDivElement>(null)

  function focusMark(id: string, reveal = false) {
    const m = marks.find((x) => x.id === id)
    if (!m) return
    if (reveal) chartTop.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
    setFocus(id)
    setView(around(history, indexAt(history, m.start), indexAt(history, m.end)))
    setPanel({ kind: 'incident', id })
  }

  function selectPolicy(id: string) {
    setSelected(id)
    setPanel({ kind: 'policy', open: true })
  }

  function toggle(id: string) {
    const next = new Set(hidden)
    if (next.has(id)) next.delete(id)
    else if (shown.length > 1) next.add(id)
    setHidden(next)
    if (next.has(selected)) setSelected(policies.find((p) => !next.has(p.id))!.id)
  }

  function tuneCopy() {
    const base = policies.find((p) => p.id === selected)!
    let k = 1
    while (policies.some((p) => p.id === `custom-${k}`)) k++
    const copy = { ...customFrom(base), id: `custom-${k}`, name: k === 1 ? `${base.name}, tuned` : `${base.name}, tuned ${k}` }
    setPolicies([...policies, copy])
    setSelected(copy.id)
    setPanel({ kind: 'policy', open: true })
  }

  const range = `${stamp(history.start)} to ${stamp(history.start + n * MINUTE)}`
  const service = builtIn ? builtIn : serviceFrom(history.name)
  const selectedPolicy = policies.find((p) => p.id === selected) ?? shown[0]!
  const custom = selectedPolicy.id.startsWith('custom')

  return (
    <div
      className={`app${dragging ? ' is-dropping' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false)
      }}
      onDrop={onDrop}
    >
      <aside className="rail">
        <div className="brand">
          <Logo />
          <div>
            <p className="brand-name">Pagewise</p>
            <p className="brand-line">Backtest SLO alerts</p>
          </div>
        </div>

        <section className="rail-section" aria-labelledby="rail-history">
          <h2 id="rail-history">History</h2>
          <select
            aria-label="History"
            value={builtIn ?? 'file'}
            onChange={(e) => {
              if (e.target.value === 'checkout') {
                const s = checkout()
                open(s.history, { builtIn: 'checkout', marks: s.marks, slo: s.slo, periodDays: s.periodDays })
                setSharedFrom(null)
              }
            }}
          >
            <option value="checkout">Checkout API, 14 days</option>
            {!builtIn && <option value="file">{history.name}</option>}
          </select>
          <button type="button" className="rail-button" onClick={() => fileInput.current?.click()}>
            <FileUp size={16} aria-hidden="true" /> Load a CSV or Prometheus export
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,.json,.txt,text/csv,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void readFile(f)
              e.target.value = ''
            }}
          />
          {loadError && (
            <p className="rail-error" role="alert">
              {loadError}
            </p>
          )}
        </section>

        <details className="rail-more" open={!narrow} key={narrow ? 'narrow' : 'wide'}>
          <summary>Objective and policies</summary>
        <section className="rail-section" aria-labelledby="rail-slo">
          <h2 id="rail-slo">Objective</h2>
          <div className="rail-fields">
            <label className="rail-field">
              <span>SLO target</span>
              <span className="suffixed">
                <input
                  inputMode="decimal"
                  value={sloDraft}
                  onChange={(e) => setSloDraft(e.target.value)}
                  onBlur={(e) => commitSlo(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && commitSlo((e.target as HTMLInputElement).value)}
                />
                <span aria-hidden="true">%</span>
              </span>
            </label>
            <label className="rail-field">
              <span>Budget period</span>
              <select value={periodDays} onChange={(e) => setPeriodDays(Number(e.target.value))}>
                <option value={7}>7 days</option>
                <option value={28}>28 days</option>
                <option value={30}>30 days</option>
              </select>
            </label>
          </div>
        </section>

        <section className="rail-section" aria-labelledby="rail-policies">
          <h2 id="rail-policies">Policies</h2>
          <ul className="policy-list">
            {policies.map((p) => (
              <li key={p.id} className={p.id === selected ? 'is-on' : undefined}>
                <input type="checkbox" aria-label={`Compare ${p.name}`} checked={!hidden.has(p.id)} disabled={!hidden.has(p.id) && shown.length === 1} onChange={() => toggle(p.id)} />
                <button type="button" aria-pressed={p.id === selected} onClick={() => selectPolicy(p.id)} disabled={hidden.has(p.id)}>
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <div className="rail-actions">
          <button type="button" className="rail-button" onClick={() => setPanel({ kind: 'share' })}>
            <Link2 size={16} aria-hidden="true" /> Share a link
          </button>
          <button type="button" className="rail-button" onClick={() => setPanel({ kind: 'explain' })}>
            <ScrollText size={16} aria-hidden="true" /> Explain with Gemini
          </button>
        </div>
        </details>
      </aside>

      <main className="work" ref={workRef}>
        <header className="work-head">
          <div className="title-row">
            <h1>{history.name.replace(/ \(synthetic\)$/, '')}</h1>
            {history.synthetic && <span className="tag">Synthetic data</span>}
            {sharedFrom && <span className="tag tag-shared">Shared link</span>}
          </div>
          <p className="work-meta">
            <span>{range}</span>
            <span>SLO {sloText(slo)} over {periodDays} days</span>
            <span>{n >= 2880 ? `${Math.round(n / 1440)} days` : mins(n)} of minute data</span>
          </p>
        </header>

        <div className="chart-bar" ref={chartTop}>
          <ul className="legend" aria-label="Key">
            <li>
              <span className="expect-key expect-page" aria-hidden="true" /> Should page
            </li>
            <li>
              <span className="expect-key expect-ticket" aria-hidden="true" /> Should open a ticket
            </li>
            <li>
              <span className="expect-key expect-quiet" aria-hidden="true" /> Should stay quiet
            </li>
            <li>
              <svg width="12" height="12" aria-hidden="true">
                <circle cx="6" cy="6" r="4.5" className="legend-wicket" />
              </svg>
              {current.policy.name} paged
            </li>
          </ul>
          {zoomed && (
            <button type="button" className="button small" onClick={() => setView(fullView(history))}>
              <Maximize2 size={14} aria-hidden="true" /> Show all {mins(n)}
            </button>
          )}
        </div>

        <Chart
          result={result}
          width={workWidth}
          view={view}
          policy={current.policy}
          runs={scores.map((sc) => sc.run)}
          selectedId={current.policy.id}
          numbers={numbers}
          pending={panel.kind === 'new' ? { start: panel.start, end: panel.end } : null}
          marks={marks}
          focus={focus}
          onSpan={(a, b) => setPanel({ kind: 'new', start: history.start + a * MINUTE, end: history.start + b * MINUTE })}
          onPickMark={focusMark}
        />
        <Lanes scores={scores} width={workWidth} view={view} selected={current.policy.id} marks={marks} focus={focus} history={history} onSelect={selectPolicy} />

        <section className="block" aria-labelledby="scorecard-title">
          <div className="block-head">
            <div>
              <h2 id="scorecard-title">Scorecard</h2>
              <p className="block-note">Ranked by missed incidents, then noisy pages, then budget spent before the page.</p>
            </div>
            <button type="button" className="button primary" onClick={() => setPanel({ kind: 'export' })}>
              <Download size={16} aria-hidden="true" /> Export rules
            </button>
          </div>
          <div className="table-scroll">
            <Scorecard scores={scores} selected={current.policy.id} onSelect={selectPolicy} />
          </div>
        </section>

        <section className="block" aria-labelledby="incidents-title">
          <div className="block-head">
            <div>
              <h2 id="incidents-title">{current.policy.name}, incident by incident</h2>
              <p className="block-note">Choose an incident to zoom to it and compare every policy on it.</p>
            </div>
            <button type="button" className="button" onClick={() => setPanel({ kind: 'new', start: history.start + view.a * MINUTE, end: history.start + Math.min(view.b, view.a + 60) * MINUTE })}>
              Add an incident
            </button>
          </div>
          <div className="table-scroll">
            <Incidents score={current} numbers={numbers} focus={focus} onFocus={(id) => focusMark(id, true)} />
          </div>
        </section>
      </main>

      <aside className={`inspector${panel.kind !== 'policy' || panel.open ? ' is-open' : ''}`} aria-label="Details">
        {panel.kind === 'policy' && (
          <PolicyPanel
            key={selectedPolicy.id}
            policy={selectedPolicy}
            editable={custom}
            canCopy={policies.length < MAX_POLICIES}
            onChange={(p) => setPolicies(policies.map((x) => (x.id === p.id ? p : x)))}
            onCopy={tuneCopy}
            onDelete={() => {
              const rest = policies.filter((p) => p.id !== selectedPolicy.id)
              setPolicies(rest)
              setSelected(rest.find((p) => !hidden.has(p.id))?.id ?? rest[0]!.id)
            }}
            onClose={() => setPanel({ kind: 'policy' })}
          />
        )}
        {panel.kind === 'incident' &&
          (() => {
            const m = marks.find((x) => x.id === panel.id)
            if (!m) return null
            return (
              <IncidentPanel
                mark={m}
                result={result}
                readOnly={false}
                onChange={(next) => setMarks(marks.map((x) => (x.id === next.id ? next : x)))}
                onDelete={() => {
                  setMarks(marks.filter((x) => x.id !== m.id))
                  setFocus(null)
                  setPanel({ kind: 'policy' })
                }}
                onClose={() => {
                  setFocus(null)
                  setPanel({ kind: 'policy' })
                }}
              />
            )
          })()}
        {panel.kind === 'new' && (
          <NewIncident
            start={panel.start}
            end={panel.end}
            bounds={{ start: history.start, end: history.start + n * MINUTE }}
            count={marks.length}
            onAdd={(m) => {
              let k = marks.length + 1
              while (marks.some((x) => x.id === `m${k}`)) k++
              const mark = { ...m, id: `m${k}` }
              setMarks([...marks, mark].sort((a, b) => a.start - b.start))
              setFocus(mark.id)
              setPanel({ kind: 'incident', id: mark.id })
            }}
            onZoom={(s, e) => setView(around(history, indexAt(history, s), indexAt(history, e), 0.1))}
            onClose={() => setPanel({ kind: 'policy' })}
          />
        )}
        {panel.kind === 'export' && <ExportPanel policy={current.policy} slo={slo} defaultService={service} onClose={() => setPanel({ kind: 'policy' })} />}
        {panel.kind === 'share' && (
          <SharePanel makeDoc={() => toShared(history, builtIn, slo, periodDays, marks, policies)} sharedFrom={sharedFrom} onClose={() => setPanel({ kind: 'policy' })} />
        )}
        {panel.kind === 'explain' && <ExplainPanel result={{ ...result, scores }} onPolicy={selectPolicy} onIncident={(id) => focusMark(id, true)} onClose={() => setPanel({ kind: 'policy' })} />}
      </aside>
      {dragging && (
        <div className="drop-hint" aria-hidden="true">
          Drop a CSV or Prometheus query_range export
        </div>
      )}
    </div>
  )
}
