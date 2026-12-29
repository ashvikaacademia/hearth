// Profile → "Get paid": my Venmo, Cash App and PayPal names, all optional. People in my circles see
// them on a Pay button, which opens the app with my name and the amount filled in.

import { type FormEvent, useEffect, useState } from 'react'
import { PAY_APPS, type PayHandles, cleanHandle } from '../payApps.ts'

interface PayAppsCardProps {
  load: () => Promise<PayHandles>
  save: (handles: PayHandles) => Promise<void>
}

export function PayAppsCard({ load, save }: PayAppsCardProps) {
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [problem, setProblem] = useState('')
  const [saved, setSaved] = useState('')

  useEffect(() => {
    load().then(
      (handles) => {
        setTyped({ ...handles })
        setStatus('ready')
      },
      () => setStatus('failed'),
    )
  }, [load])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const handles: PayHandles = {}
    for (const app of PAY_APPS) {
      const clean = cleanHandle(app.id, typed[app.id] ?? '')
      if (clean === null) return setProblem(`That ${app.name} name doesn’t look right. Type just the name, like ${app.example}.`)
      if (clean) handles[app.id] = clean
    }
    setProblem('')
    save(handles).then(
      () => setSaved(Object.keys(handles).length ? 'Saved. People in your circles can now pay you from Hearth.' : 'Saved. Nothing is shared.'),
      () => setProblem('Couldn’t save. Check your connection and try again.'),
    )
  }

  return (
    <section className="card" aria-labelledby="pay-apps-heading">
      <h2 id="pay-apps-heading">Get paid</h2>
      <p className="card-subtitle">
        Optional. Add the apps you use, and people in your circles get a Pay button that opens it with your name and
        the amount filled in. Only people in your circles see these. Hearth never moves money.
      </p>
      {status === 'loading' ? (
        <p className="hint" role="status">
          Loading…
        </p>
      ) : status === 'failed' ? (
        <p className="field-error" role="alert">
          Couldn&rsquo;t load your apps. Check your connection, then reload the page.
        </p>
      ) : (
        <form aria-label="Payment apps" onSubmit={handleSubmit} noValidate>
          {PAY_APPS.map((app) => (
            <div className="field" key={app.id}>
              <label htmlFor={`pay-${app.id}`}>
                {app.name} ({app.prefix}name)
              </label>
              <input
                id={`pay-${app.id}`}
                type="text"
                value={typed[app.id] ?? ''}
                placeholder={app.example}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                onChange={(event) => {
                  setTyped({ ...typed, [app.id]: event.target.value })
                  setSaved('')
                }}
              />
            </div>
          ))}
          <p className="hint">Tip: set Venmo to private, so your payments aren&rsquo;t public there.</p>
          {problem && (
            <p className="field-error" role="alert">
              {problem}
            </p>
          )}
          <div className="form-actions">
            <button type="submit" className="primary-button">
              Save
            </button>
            {saved && (
              <span className="hint" role="status">
                {saved}
              </span>
            )}
          </div>
        </form>
      )}
    </section>
  )
}
