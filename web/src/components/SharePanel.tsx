import { useState } from 'react'
import { Check, Copy, Link2, Trash2 } from 'lucide-react'
import { ShareError, type SharedScenario } from '@pagewise/core'
import { canDelete, linkFor, remove, share, type Shared } from '../lib/share.ts'
import { stamp } from '../lib/format.ts'
import { Panel } from './Inspector.tsx'

interface Props {
  makeDoc: () => SharedScenario
  sharedFrom: Shared | null
  onClose: () => void
}

export function SharePanel({ makeDoc, sharedFrom, onClose }: Props) {
  const [made, setMade] = useState<Shared | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [removed, setRemoved] = useState(false)
  let summary = ''
  let docError: string | null = null
  try {
    const doc = makeDoc()
    summary = doc.builtIn
      ? 'The link holds the SLO, the policies and the incident marks. The built-in history is named, not copied.'
      : `The link holds the SLO, the policies, the incident marks and ${doc.history!.total.length.toLocaleString('en')} minutes of request counts.`
  } catch (e) {
    docError = e instanceof ShareError ? e.message : 'This scenario cannot be shared.'
  }

  async function create() {
    setBusy(true)
    setError(null)
    try {
      setMade(await share(makeDoc()))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The link could not be made.')
    } finally {
      setBusy(false)
    }
  }

  async function del(id: string) {
    setBusy(true)
    setError(null)
    try {
      await remove(id)
      setRemoved(true)
      setMade(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The link could not be removed.')
    } finally {
      setBusy(false)
    }
  }

  const link = made ? linkFor(made.id) : null
  return (
    <Panel title="Share a link" onClose={onClose}>
      {sharedFrom && (
        <p className="panel-lede">
          You opened this scenario from a shared link that stops working on {stamp(Date.parse(sharedFrom.expiresAt))}.
        </p>
      )}
      {docError ? (
        <p className="field-error" role="alert">
          {docError}
        </p>
      ) : (
        <p className="panel-note">{summary} Links stop working after 30 days. Anyone with the link can open it.</p>
      )}
      {link ? (
        <>
          <div className="link-row">
            <input readOnly value={link} aria-label="Shared link" onFocus={(e) => e.currentTarget.select()} />
            <button
              type="button"
              className="button primary"
              onClick={async () => {
                await navigator.clipboard.writeText(link)
                setCopied(true)
                setTimeout(() => setCopied(false), 1600)
              }}
            >
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="panel-note">Expires {stamp(Date.parse(made!.expiresAt))}. This browser keeps the key to remove it sooner.</p>
          <div className="actions">
            <button type="button" className="button danger" disabled={busy} onClick={() => del(made!.id)}>
              <Trash2 size={16} aria-hidden="true" /> Remove link
            </button>
          </div>
        </>
      ) : (
        <div className="actions">
          <button type="button" className="button primary" disabled={busy || !!docError} onClick={create}>
            <Link2 size={16} aria-hidden="true" /> {busy ? 'Making link…' : 'Make link'}
          </button>
          {sharedFrom && canDelete(sharedFrom.id) && !removed && (
            <button type="button" className="button danger" disabled={busy} onClick={() => del(sharedFrom.id)}>
              <Trash2 size={16} aria-hidden="true" /> Remove the link you opened
            </button>
          )}
        </div>
      )}
      {removed && <p className="panel-note">The link is removed. Anyone who opens it now sees that it has expired.</p>}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </Panel>
  )
}
