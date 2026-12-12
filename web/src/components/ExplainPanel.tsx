import { useRef, useState } from 'react'
import { ScrollText, Square } from 'lucide-react'
import type { Backtest } from '@pagewise/core'
import { buildPrompt } from '../lib/explain.ts'
import { generate, GeminiError, loadKey, saveKey } from '../lib/gemini.ts'
import { Cited, Panel } from './Inspector.tsx'

interface Props {
  result: Backtest
  onPolicy: (id: string) => void
  onIncident: (id: string) => void
  onClose: () => void
}

export function ExplainPanel({ result, onPolicy, onIncident, onClose }: Props) {
  const initial = loadKey()
  const [key, setKey] = useState(initial.key)
  const [remember, setRemember] = useState(initial.remembered)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const policies = result.scores.map((s) => s.policy)
  const incidents = result.scores[0]?.marks.map((m) => m.mark) ?? []

  async function run() {
    saveKey(key.trim(), remember)
    setBusy(true)
    setError(null)
    setText('')
    abort.current = new AbortController()
    try {
      await generate(key.trim(), buildPrompt(result), setText, abort.current.signal)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e instanceof GeminiError ? e.message : 'Gemini could not answer. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title="Explain the scorecard" onClose={onClose}>
      <p className="panel-note">Gemini reads the scorecard and the incident names, never the history itself. Your key goes from this browser straight to Google.</p>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          if (key.trim() && !busy) void run()
        }}
      >
        <label className="field">
          <span>Gemini API key</span>
          <input type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste a key from Google AI Studio" />
        </label>
        <label className="check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Remember the key in this browser
        </label>
        <div className="actions">
          {busy ? (
            <button type="button" className="button" onClick={() => abort.current?.abort()}>
              <Square size={14} aria-hidden="true" /> Stop
            </button>
          ) : (
            <button type="submit" className="button primary" disabled={!key.trim()}>
              <ScrollText size={16} aria-hidden="true" /> Explain
            </button>
          )}
        </div>
      </form>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {text && (
        <div className="explain-text" aria-live="polite" aria-busy={busy}>
          {text.split(/\n{2,}/).map((para, i) => (
            <p key={i}>
              <Cited
                text={para}
                policies={policies.map((p) => p.name)}
                incidents={incidents}
                onPolicy={(i) => onPolicy(policies[i]!.id)}
                onIncident={(i) => onIncident(incidents[i]!.id)}
              />
            </p>
          ))}
        </div>
      )}
    </Panel>
  )
}
