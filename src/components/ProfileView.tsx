// The Profile page: my twin avatar, name and age (set once, copied into every circle),
// plus my settings. Opened from the avatar at the top right.

import { type FormEvent, type ReactNode, useState } from 'react'
import { AVATAR_COLORS, AVATAR_EXTRAS, AVATAR_EXTRA_LABELS, type Avatar, type AvatarColor, DEFAULT_AVATAR } from '../avatars.ts'
import type { Hearth } from '../hearth.ts'
import { CLEAR_AFTER_CHOICES, clearAfterLabel } from '../inbox.ts'
import { MAX_AGE, MAX_NAME_LENGTH, ageFromBirthYear, birthYearFromAge, parseAge } from '../members.ts'
import type { Entry } from '../entries.ts'
import { downloadCsv } from '../exportCsv.ts'
import { CHIMES, type Chime, playChime, popupsSupported, saveAlertSettings, useAlertSettings } from '../alerts.ts'
import type { PayHandles } from '../payApps.ts'
import { CapitalsSwitch } from './CapitalsSwitch.tsx'
import { PayAppsCard } from './PayAppsCard.tsx'
import { PrivacyCard } from './PrivacyCard.tsx'
import { InstallCard } from './InstallCard.tsx'
import { SharingCard } from './SharingCard.tsx'
import { setSimpleView, useSimpleView } from '../simpleView.ts'
import { setTheme, useTheme } from '../theme.ts'
import { TwinAvatar } from './TwinAvatar.tsx'

interface ProfileViewProps {
  profile: NonNullable<Hearth['profile']>
  inbox: Hearth['inbox']
  isKid: boolean // a Kid's age is set by a grown-up in the circle
  onSignOut?: () => void
  accountCard?: ReactNode // the Account card (password, email), shown between Profile and Settings
  entries?: Entry[] // my day log and money, for "Download my data"
  kidAge?: number | null // set when I'm a kid in the circle I'm looking at: shows the Privacy card
  pay?: { load: () => Promise<PayHandles>; save: (handles: PayHandles) => Promise<void> } // signed in: "Get paid"
  privacyGranted?: boolean // a grown-up let me (under 13) hide my day log
  onTakeTour?: () => void // the guided tour again
  onPretendLongBreak?: () => Promise<void> // localhost only: test the tour coming back after 4 weeks
}

const COLOR_NAMES: Record<AvatarColor, string> = {
  cream: 'Cream',
  butter: 'Butter',
  peach: 'Peach',
  rose: 'Rose',
  sage: 'Sage',
  sky: 'Sky',
  lilac: 'Lilac',
}

export function ProfileView({ profile, inbox, isKid, onSignOut, accountCard, entries = [], kidAge, privacyGranted, onTakeTour, onPretendLongBreak, pay }: ProfileViewProps) {
  const avatar = profile.avatar ?? DEFAULT_AVATAR
  const [name, setName] = useState(profile.name)
  const [age, setAge] = useState(profile.birthYear === null ? '' : String(ageFromBirthYear(profile.birthYear)))
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')
  const [error, setError] = useState('')

  // Tapping a colour or extra saves straight away; the preview at the top shows it.
  function saveAvatar(next: Avatar) {
    setStatus('saving')
    profile.save({ avatar: next }).then(
      () => setStatus('saved'),
      () => setStatus('failed'),
    )
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const myAge = parseAge(age)
    if (name.trim() === '') return setError('Type a name first.')
    if (!isKid && age.trim() !== '' && myAge === null) {
      return setError(`Type your age as a whole number from 0 to ${MAX_AGE}, or leave it empty.`)
    }
    setError('')
    setStatus('saving')
    const changes = isKid ? { name } : { name, birthYear: myAge === null ? null : birthYearFromAge(myAge) }
    profile.save(changes).then(
      () => setStatus('saved'),
      () => setStatus('failed'),
    )
  }

  return (
    <>
      <section className="card" aria-labelledby="profile-heading">
        <div className="profile-head">
          <TwinAvatar avatar={avatar} size={72} label="Your avatar" />
          <div>
            <h2 id="profile-heading">{profile.name}</h2>
            {profile.email && <p className="card-subtitle">{profile.email}</p>}
          </div>
        </div>

        {/* Pick a colour, then an extra. Each choice shows as a little twin. */}
        <fieldset className="avatar-picker">
          <legend>Colour</legend>
          <div className="avatar-options">
            {(Object.keys(AVATAR_COLORS) as AvatarColor[]).map((color) => (
              <button
                key={color}
                type="button"
                className="avatar-option"
                aria-pressed={avatar.color === color}
                aria-label={COLOR_NAMES[color]}
                onClick={() => saveAvatar({ ...avatar, color })}
              >
                <TwinAvatar avatar={{ color, extra: 'none' }} size={40} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="avatar-picker">
          <legend>Extra</legend>
          <div className="avatar-options">
            {AVATAR_EXTRAS.map((extra) => (
              <button
                key={extra}
                type="button"
                className="avatar-option"
                aria-pressed={avatar.extra === extra}
                aria-label={AVATAR_EXTRA_LABELS[extra]}
                onClick={() => saveAvatar({ ...avatar, extra })}
              >
                <TwinAvatar avatar={{ color: avatar.color, extra }} size={40} />
              </button>
            ))}
          </div>
        </fieldset>

        <form aria-label="Name and age" onSubmit={handleSubmit} noValidate>
          <div className="field-row">
            <div className="field">
              <label htmlFor="profile-name">Name</label>
              <input
                id="profile-name"
                type="text"
                value={name}
                maxLength={MAX_NAME_LENGTH}
                autoComplete="name"
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="field field-fixed">
              <label htmlFor="profile-age">Age (optional)</label>
              <input
                id="profile-age"
                type="text"
                inputMode="numeric"
                value={age}
                disabled={isKid}
                onChange={(event) => setAge(event.target.value)}
              />
            </div>
          </div>
          <p className="hint">
            {isKid
              ? 'As a Kid, your age is set by a grown-up in your circle.'
              : 'Saved once here, and used in every circle you’re in. It goes up by itself each January.'}
          </p>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button type="submit" className="primary-button" disabled={status === 'saving'}>
              Save
            </button>
          </div>
        </form>
        <p className={status === 'failed' ? 'field-error' : 'hint'} role="status">
          {status === 'saving' && 'Saving…'}
          {status === 'saved' && 'Saved to your Profile and your circles.'}
          {status === 'failed' && 'Couldn’t save that. Check your connection and try again.'}
        </p>
      </section>

      {/* Kids choose what to hide (as far as their age allows); everyone else what to share. */}
      {kidAge !== undefined ? (
        <PrivacyCard age={kidAge} granted={privacyGranted} privacy={profile.privacy} onSave={profile.savePrivacy} />
      ) : (
        <SharingCard sharing={profile.sharing} onSave={profile.saveSharing} />
      )}

      {accountCard}

      {/* Payment app names to share with my circles; not for under-13s. */}
      {pay && !(kidAge !== undefined && (kidAge === null || kidAge < 13)) && <PayAppsCard load={pay.load} save={pay.save} />}

      <InstallCard />

      <section className="card" aria-labelledby="settings-heading">
        <h2 id="settings-heading">Settings</h2>
        <DarkModeSetting />
        <SimpleViewSetting />
        <p className="hint">
          <a href="#accessibility">Using Hearth with a keyboard, screen reader or bigger text</a>
        </p>
        {onTakeTour && (
          <div className="form-actions">
            <button type="button" className="secondary-button" onClick={onTakeTour}>
              Take the tour
            </button>
          </div>
        )}
        {/* DEV is false in the live build, so the builder drops this button's code entirely. */}
        {import.meta.env.DEV && onPretendLongBreak && <PretendLongBreak pretend={onPretendLongBreak} />}
        <CapitalsSwitch />
        {inbox && <NotificationSettings />}
        {inbox && (
          // Each person picks how long read Inbox messages stay. Unread ones always stay.
          <div className="inbox-setting">
            <label htmlFor="inbox-clear-after">Clear read Inbox messages after</label>
            <select
              id="inbox-clear-after"
              value={inbox.clearAfterDays === null ? 'never' : String(inbox.clearAfterDays)}
              onChange={(event) =>
                inbox.setClearAfterDays(
                  CLEAR_AFTER_CHOICES.find((days) => String(days ?? 'never') === event.target.value) ?? null,
                )
              }
            >
              {CLEAR_AFTER_CHOICES.map((days) => (
                <option key={String(days)} value={days === null ? 'never' : String(days)}>
                  {clearAfterLabel(days)}
                </option>
              ))}
            </select>
          </div>
        )}
        {onSignOut && (
          <div className="form-actions">
            <button type="button" className="secondary-button" onClick={onSignOut}>
              Sign out
            </button>
          </div>
        )}
      </section>

      {/* Last: downloading everything is rarely needed. */}
      <section className="card" aria-labelledby="your-data-heading">
        <h2 id="your-data-heading">Your data</h2>
        <p className="card-subtitle">
          Your day log and money as a spreadsheet file (CSV) that Google Sheets, Excel or Numbers can open.
        </p>
        <button type="button" className="secondary-button" disabled={entries.length === 0} onClick={() => downloadCsv(entries)}>
          Download my data
        </button>
        {entries.length === 0 && <p className="hint">Nothing to download yet. Add something on Today first.</p>}
      </section>
    </>
  )
}

// An on/off setting: a real switch, so screen readers say whether it's on ("Dark mode, switch, on").
function SettingSwitch({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="simple-setting">
      <button type="button" role="switch" aria-checked={on} className="switch-button" onClick={() => onChange(!on)}>
        <span className="switch-track" aria-hidden="true">
          <span className="switch-thumb" />
        </span>
        {label}
      </button>
      <p className="hint">{hint}</p>
    </div>
  )
}

// Notifications: a chime (which one, how loud, or muted) and the computer's own pop-ups.
// Kept per device, like other apps' sound settings.
function NotificationSettings() {
  const settings = useAlertSettings()
  const [popupProblem, setPopupProblem] = useState('')
  const [testSent, setTestSent] = useState(false) // a test pop-up was just shown: say what to do if none appeared

  async function setPopups(on: boolean) {
    setPopupProblem('')
    if (!on) return saveAlertSettings({ popups: false })
    if (!popupsSupported()) return setPopupProblem('This browser can’t show pop-ups.')
    // The browser asks once; after that it remembers the answer.
    const answer = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
    if (answer === 'granted') saveAlertSettings({ popups: true })
    else setPopupProblem('Your browser is blocking pop-ups for Hearth. Allow notifications for this site in the browser’s settings (the icon left of the address), then try again.')
  }

  function testPopup() {
    setPopupProblem('')
    if (!popupsSupported() || Notification.permission !== 'granted') {
      setPopupProblem('Your browser isn’t allowing pop-ups for Hearth. Turn the switch off and on again to ask.')
      return
    }
    new Notification('Hearth', { body: 'This is how a new message will look.', icon: '/icon-192.png' })
    setTestSent(true)
  }

  return (
    <fieldset className="notification-settings">
      <legend>Notifications on this device</legend>
      <SettingSwitch
        label="Sound"
        hint="A chime when something new reaches your Inbox while Hearth is open. Turn off to mute."
        on={settings.sound}
        onChange={(on) => saveAlertSettings({ sound: on })}
      />
      {settings.sound && (
        <div className="field-row alert-sound-row">
          <div className="field">
            <label htmlFor="alert-chime">Chime</label>
            <select
              id="alert-chime"
              value={settings.chime}
              onChange={(event) => {
                const chime = event.target.value as Chime
                saveAlertSettings({ chime })
                playChime(chime, settings.volume) // hear it straight away
              }}
            >
              {Object.entries(CHIMES).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="alert-volume">Volume ({settings.volume}%)</label>
            <input
              id="alert-volume"
              type="range"
              min={5}
              max={100}
              step={5}
              value={settings.volume}
              onChange={(event) => saveAlertSettings({ volume: Number(event.target.value) })}
              onPointerUp={() => playChime(settings.chime, settings.volume)} // hear the new loudness
            />
          </div>
          <div className="field field-fixed">
            <button type="button" className="secondary-button" onClick={() => playChime(settings.chime, settings.volume)}>
              ▶ Play
            </button>
          </div>
        </div>
      )}
      <SettingSwitch
        label="Pop-ups on this computer"
        hint="While Hearth is in the background, your computer shows a pop-up with its own sound, so Do Not Disturb silences it. Hearth has to be open in a tab."
        on={settings.popups}
        onChange={(on) => void setPopups(on)}
      />
      {settings.popups && (
        // Shows one straight away. If nothing appears, the computer is blocking the browser's pop-ups.
        <div className="form-actions">
          <button type="button" className="secondary-button" onClick={testPopup}>
            Test pop-up
          </button>
        </div>
      )}
      {settings.popups && testSent && (
        <p className="hint" role="status">
          Sent. Nothing showed up? On a Mac: System Settings → Notifications → your browser → Allow notifications. On
          Windows: Settings → System → Notifications.
        </p>
      )}
      {popupProblem && (
        <p className="field-error" role="alert">
          {popupProblem}
        </p>
      )}
    </fieldset>
  )
}

// Dark mode: the same switch as the moon button at the top.
function DarkModeSetting() {
  const dark = useTheme() === 'dark'
  return (
    <SettingSwitch
      label="Dark mode"
      hint="Darker colours, easier on the eyes at night."
      on={dark}
      onChange={(on) => setTheme(on ? 'dark' : 'light')}
    />
  )
}

// Simple view: no pictures, animations or decoration.
function SimpleViewSetting() {
  return (
    <SettingSwitch
      label="Simple view"
      hint="No pictures, animations or decoration: just your things and the buttons."
      on={useSimpleView()}
      onChange={setSimpleView}
    />
  )
}

// Localhost only (never on the live site): sets "last opened" to 5 weeks ago, so signing in again
// shows the tour, as it would after a real 4-week break.
function PretendLongBreak({ pretend }: { pretend: () => Promise<void> }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  return (
    <div className="form-actions">
      <button
        type="button"
        className="secondary-button"
        onClick={() => pretend().then(() => setState('done'), () => setState('failed'))}
      >
        Test: pretend I was away 5 weeks
      </button>
      {state === 'done' && <p className="hint" role="status">Done. Sign out and sign in again (or reload) to see the tour.</p>}
      {state === 'failed' && <p className="hint" role="alert">Couldn’t save that. Check your connection and try again.</p>}
    </div>
  )
}
