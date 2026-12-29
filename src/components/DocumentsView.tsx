// The Documents tab: my Google Drive folder, seen from Hearth (names and details only), with a preview,
// and a guide to keeping documents safe and naming them well. Private: my circle never sees it.
// Downloading or changing a file happens in Google Drive.

import { type FormEvent, useEffect, useRef, useState } from 'react'
import type { DriveItem } from '../driveFolder.ts'
import { badgeOf, previewLink } from '../driveFolder.ts'
import { missingFolders, tidyHints } from '../smartFolders.ts'
import type { Documents } from '../useDocuments.ts'
import { DocumentGuide } from './DocumentGuide.tsx'

export function DocumentsView({ docs }: { docs: Documents }) {
  const [previewing, setPreviewing] = useState<DriveItem | null>(null)
  return (
    <>
      <section className="card" data-tour="documents" aria-labelledby="documents-heading">
        <h2 id="documents-heading">Documents</h2>
        <p className="card-subtitle">
          Your Google Drive folder, right here. Only you see it; your circle never does. Hearth reads file names, not what&rsquo;s
          inside them, and stores nothing but the folder&rsquo;s link.
        </p>
        {docs.mode === 'demo' && (
          <p className="guide-note">
            <strong>Demo:</strong> these are example files. With an account, you link your own Google Drive folder.
          </p>
        )}
        <FolderArea docs={docs} onPreview={setPreviewing} />
        {docs.error && (
          <p className="field-error" role="alert">
            {docs.error}
          </p>
        )}
      </section>
      {previewing && <Preview item={previewing} demo={docs.mode === 'demo'} onClose={() => setPreviewing(null)} />}
      <DocumentGuide />
    </>
  )
}

function FolderArea({ docs, onPreview }: { docs: Documents; onPreview: (item: DriveItem) => void }) {
  if (docs.status === 'loading') return <p className="hint" role="status">Loading…</p>
  if (docs.status === 'connect') {
    return (
      <div className="docs-step">
        <p>
          <strong>Step 1:</strong> let Hearth see the <em>names</em> of your Google Drive files (not what&rsquo;s inside them).
        </p>
        <button type="button" className="primary-button" disabled={docs.busy} onClick={docs.connect}>
          {docs.busy ? 'Connecting…' : 'Connect Google Drive'}
        </button>
      </div>
    )
  }
  if (docs.status === 'pickFolder') return <PickFolder docs={docs} />
  return <FolderList docs={docs} onPreview={onPreview} />
}

function PickFolder({ docs }: { docs: Documents }) {
  const [link, setLink] = useState('')
  const [problem, setProblem] = useState('')
  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!docs.chooseFolder(link)) setProblem('That isn’t a Google Drive folder link. It looks like drive.google.com/drive/folders/…')
  }
  return (
    <form className="docs-step" aria-label="Link a folder" onSubmit={handleSubmit} noValidate>
      <p>
        <strong>Step 2:</strong> in Google Drive, right-click your documents folder → <em>Share</em> → <em>Copy link</em>, then
        paste it here. (Keep the folder <strong>Restricted</strong>: see the guide below.)
      </p>
      <div className="field-row">
        <div className="field">
          <label htmlFor="folder-link">Folder link</label>
          <input
            id="folder-link"
            type="url"
            inputMode="url"
            value={link}
            placeholder="https://drive.google.com/drive/folders/…"
            aria-invalid={problem !== ''}
            onChange={(event) => {
              setLink(event.target.value)
              setProblem('')
            }}
          />
        </div>
      </div>
      {problem && (
        <p className="field-error" role="alert">
          {problem}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="primary-button">
          Show my folder
        </button>
      </div>
    </form>
  )
}

function FolderList({ docs, onPreview }: { docs: Documents; onPreview: (item: DriveItem) => void }) {
  const demo = docs.mode === 'demo'
  return (
    <>
      {/* Where I am: the linked folder, then any subfolders. Earlier steps go back up. */}
      <nav aria-label="Folder" className="docs-path">
        {docs.path.map((step, index) =>
          index === docs.path.length - 1 ? (
            <strong key={step.id} aria-current="page">
              {step.name}
            </strong>
          ) : (
            <span key={step.id}>
              <button type="button" className="link-button" onClick={() => docs.goTo(index)}>
                {step.name}
              </button>
              <span aria-hidden="true"> › </span>
            </span>
          ),
        )}
      </nav>
      {docs.busy ? (
        <p className="hint" role="status">
          Reading the folder…
        </p>
      ) : docs.items.length === 0 ? (
        <p className="empty-state">This folder is empty.</p>
      ) : (
        <ul className="timeline docs-list" aria-label="Files">
          {docs.items.map((item) => (
            <li key={item.id} className="timeline-item">
              <span className={`docs-kind decoration kind-${item.isFolder ? 'folder' : 'file'}`} aria-hidden="true">
                {item.isFolder ? '▸' : badgeOf(item.kind)}
              </span>
              <div className="timeline-body">
                <span className="timeline-text">{item.name}</span>
                <span className="timeline-time">
                  {item.kind}
                  {item.modified && ` · changed ${item.modified.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`}
                </span>
              </div>
              {item.isFolder ? (
                <button type="button" className="remove-button" aria-label={`Open folder ${item.name}`} onClick={() => docs.openFolder({ id: item.id, name: item.name })}>
                  Open
                </button>
              ) : (
                <button type="button" className="remove-button" aria-label={`Preview ${item.name}`} onClick={() => onPreview(item)}>
                  Preview
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!docs.busy && <SmartFolders docs={docs} />}
      <div className="bank-link-actions">
        {!demo && docs.folderLink && (
          <a className="secondary-button link-as-button" href={docs.folderLink} target="_blank" rel="noopener noreferrer">
            Open in Google Drive ↗
          </a>
        )}
        {!demo && (
          <>
            <button type="button" className="link-button" disabled={docs.refreshing} onClick={docs.refresh}>
              {docs.refreshing ? 'Refreshing…' : '↻ Refresh'}
            </button>
            <button type="button" className="link-button" onClick={docs.changeFolder}>
              Change folder
            </button>
          </>
        )}
      </div>
    </>
  )
}

// Smart hints from file names: loose files and the folder each belongs in, and folders worth adding
// (in the linked folder only). Hearth can't move files: "Open in Google Drive" is where you drag them.
function SmartFolders({ docs }: { docs: Documents }) {
  const open = docs.path.at(-1)
  const hints = tidyHints(docs.items, open?.name ?? '')
  const missing = open !== undefined && open.id === docs.linkedId ? missingFolders(docs.items) : []
  if (hints.length === 0 && missing.length === 0) return null
  return (
    <div className="smart-folders">
      {hints.length > 0 && (
        <>
          <h3>Suggested spots for loose files ({hints.length})</h3>
          <p className="hint">
            From their names, these files look like they belong in a folder. Hearth can&rsquo;t move files: open this folder in
            Google Drive and drag each one onto its folder (<em>New → New folder</em> makes one).
          </p>
          <ul className="tidy-list" aria-label="Files to tidy">
            {hints.map(({ item, folder, exists }) => (
              <li key={item.id}>
                <span className="tidy-name">{item.name}</span>
                <span className="tidy-arrow" aria-hidden="true">
                  →
                </span>
                <span>
                  put it in {exists ? 'your' : 'a'} <strong>{folder}</strong> folder{!exists && <span className="hint"> (make it first)</span>}
                </span>
              </li>
            ))}
          </ul>
          {docs.mode === 'live' && docs.folderLink && (
            <a className="secondary-button link-as-button tidy-open" href={docs.folderLink} target="_blank" rel="noopener noreferrer">
              Open this folder in Google Drive ↗
            </a>
          )}
        </>
      )}
      {missing.length > 0 && (
        <>
          <h3>Folders you might add</h3>
          <ul className="folder-ideas" aria-label="Folders you might add">
            {missing.map((folder) => (
              <li key={folder}>{folder}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

// The file in Google Drive's own preview. Some browsers (Safari) block Google's sign-in inside other
// sites, so "Open in Google Drive" is always right there too.
function Preview({ item, demo, onClose }: { item: DriveItem; demo: boolean; onClose: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus() // keyboard and screen reader users land on the preview
    heading.current?.scrollIntoView({ block: 'start' })
  }, [item])
  const src = demo ? null : previewLink(item.link)
  return (
    <section className="card docs-preview" aria-labelledby="preview-heading">
      <div className="docs-preview-head">
        <h3 id="preview-heading" ref={heading} tabIndex={-1}>
          {item.name}
        </h3>
        <button type="button" className="link-button" onClick={onClose}>
          Close preview
        </button>
      </div>
      {src ? (
        <iframe className="docs-frame" src={src} title={`Preview of ${item.name}`} sandbox="allow-scripts allow-same-origin allow-popups" />
      ) : (
        <p className="empty-state">{demo ? 'In the demo there’s nothing to preview: with an account, your file shows here.' : 'Google Drive can’t preview this one here.'}</p>
      )}
      {!demo && (
        <p className="hint">
          Not showing? Some browsers block Google inside other sites.{' '}
          <a href={item.link} target="_blank" rel="noopener noreferrer">
            Open in Google Drive ↗
          </a>{' '}
          to view, download or change it.
        </p>
      )}
    </section>
  )
}
