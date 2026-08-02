import {
  BellSimple,
  Brain,
  Check,
  Cpu,
  Eye,
  Gear,
  Moon,
  Palette,
  ShieldCheck,
  SpeakerHigh,
  Sun,
  Trash,
  UserFocus,
  Warning,
} from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { getAgentStatus } from '../core/agent'
import { dispatchWorldAction, resetWorld, scheduleSave } from '../core/runtime'
import { useSystemStore } from '../core/stores/system'
import type { PermissionKey, PermissionLevel, Preferences } from '../core/types'

const SETTINGS_SECTIONS = [
  ['appearance', 'Appearance', Palette],
  ['accessibility', 'Accessibility', Eye],
  ['brixy', 'BRIXY', Brain],
  ['permissions', 'Permissions', ShieldCheck],
  ['activity', 'Activity', BellSimple],
] as const

export function SettingsApp() {
  const preferences = useSystemStore((state) => state.preferences)
  const memories = useSystemStore((state) => state.memories)
  const events = useSystemStore((state) => state.events)
  const toggleMemory = useSystemStore((state) => state.toggleMemory)
  const deleteMemory = useSystemStore((state) => state.deleteMemory)
  const setConversation = useSystemStore((state) => state.setConversation)
  const showAssistant = useSystemStore((state) => state.showAssistant)
  const assistantVisible = useSystemStore((state) => state.assistantVisible)
  const firstRun = useSystemStore((state) => state.firstRun)
  const setFirstRun = useSystemStore((state) => state.setFirstRun)
  const setAssistant = useSystemStore((state) => state.setAssistant)
  const [section, setSection] = useState<(typeof SETTINGS_SECTIONS)[number][0]>('appearance')
  const [confirmReset, setConfirmReset] = useState(false)
  const [pendingMemoryDelete, setPendingMemoryDelete] = useState<string>()
  const [agentStatus, setAgentStatus] = useState<{ configured: boolean; model: string }>({ configured: false, model: 'local rules' })

  useEffect(() => {
    void getAgentStatus().then(setAgentStatus)
  }, [])

  const patch = (next: Partial<Preferences>) => dispatchWorldAction({ type: 'preferences.patch', patch: next })
  const patchPermission = (key: PermissionKey, value: PermissionLevel) => patch({
    permissions: { ...preferences.permissions, [key]: value },
  })

  return (
    <div className="app settings-app">
      <aside className="settings-sidebar">
        <div className="settings-brand"><Gear weight="duotone" /><span><strong>SETTINGS</strong><small>FOGDECK / LOCAL</small></span></div>
        {SETTINGS_SECTIONS.map(([id, label, Icon]) => (
          <button type="button" key={id} className={section === id ? 'active' : ''} onClick={() => setSection(id)}><Icon />{label}</button>
        ))}
        <div className="settings-local"><ShieldCheck /><span><strong>LOCAL STATE</strong><small>No account or cloud sync</small></span></div>
      </aside>
      <section className="settings-content">
        {section === 'appearance' && (
          <>
            <header><p className="eyebrow">DISPLAY</p><h1>Appearance</h1><p>Fog, enamel, daylight, and three excellent cats. Dark mode remains one click away.</p></header>
            <div className="setting-block">
              <h2>Theme</h2>
              <div className="segmented">
                {([
                  ['system', 'System', Palette],
                  ['light', 'Light', Sun],
                  ['dark', 'Dark', Moon],
                ] as const).map(([value, label, Icon]) => (
                  <button type="button" key={value} className={preferences.theme === value ? 'active' : ''} onClick={() => patch({ theme: value })}><Icon />{label}{preferences.theme === value && <Check />}</button>
                ))}
              </div>
            </div>
            <div className="setting-block">
              <h2>Wallpaper</h2>
              <div className="wallpaper-picker">
                {([
                  ['night-cats', 'Night crew', '/assets/wallpapers/night-cats.png'],
                  ['meteor-cat', 'Tea at the end', '/assets/wallpapers/meteor-cat.jpg'],
                  ['hill-cat', 'Bliss intruder', '/assets/wallpapers/hill-cat.jpg'],
                ] as const).map(([value, label, image]) => (
                  <button type="button" key={value} className={preferences.wallpaper === value ? 'active' : ''} onClick={() => patch({ wallpaper: value })}>
                    <img src={image} alt="" width="144" height="81" /><span>{label}</span>{preferences.wallpaper === value && <Check />}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        {section === 'accessibility' && (
          <>
            <header><p className="eyebrow">ACCESS</p><h1>Accessibility</h1><p>Motion, audio, and discoverability stay under your control.</p></header>
            <SettingToggle icon={Eye} label="Show hidden files" detail="Reveal .system and .lost+found throughout Explorer." checked={preferences.showHidden} onChange={(value) => patch({ showHidden: value })} />
            <SettingToggle icon={UserFocus} label="Reduce motion" detail="Remove boot, window, BRIXY, and notification motion." checked={preferences.reducedMotion} onChange={(value) => patch({ reducedMotion: value })} />
            <SettingToggle icon={SpeakerHigh} label="Allow sound" detail="Sound never starts without a direct playback click." checked={preferences.sound} onChange={(value) => patch({ sound: value })} />
          </>
        )}
        {section === 'brixy' && (
          <>
            <header><p className="eyebrow">RESIDENT ASSISTANT</p><h1>BRIXY</h1><p>BRIXY moves with your work. Local actions stay deterministic; NVIDIA conversation is optional and falls back cleanly.</p></header>
            <div className={`agent-status${agentStatus.configured ? ' connected' : ''}`}>
              <Cpu />
              <span><strong>{agentStatus.configured ? 'NVIDIA agent ready' : 'Local intelligence active'}</strong><small>{agentStatus.configured ? agentStatus.model : 'Add a key to NVIDIA_API_KEY.txt, then restart the dev server.'}</small></span>
            </div>
            <div className="setting-block form-grid">
              <label>Initiative
                <select name="brixy-initiative" value={preferences.initiative} onChange={(event) => patch({ initiative: event.target.value as Preferences['initiative'] })}>
                  <option value="off">Off</option><option value="low">Low</option><option value="standard">Standard</option>
                </select>
              </label>
              <label>Tone
                <select name="brixy-tone" value={preferences.tone} onChange={(event) => patch({ tone: event.target.value as Preferences['tone'] })}>
                  <option value="brief">Brief</option><option value="dry">Dry</option><option value="neutral">Neutral</option>
                </select>
              </label>
            </div>
            <div className="setting-block personality-grid">
              <SettingRange label="Humor" detail="Situational, never at your expense." value={preferences.humor} onChange={(value) => patch({ humor: value })} />
              <SettingRange label="Warmth" detail="Attentive without becoming syrupy." value={preferences.warmth} onChange={(value) => patch({ warmth: value })} />
              <SettingRange label="Candor" detail="How directly BRIXY says the useful thing." value={preferences.candor} onChange={(value) => patch({ candor: value })} />
            </div>
            <SettingToggle icon={SpeakerHigh} label="Voice replies" detail="Use a local browser voice only after you enable it." checked={preferences.voiceReplies} onChange={(value) => patch({ voiceReplies: value })} />
            <SettingToggle icon={Brain} label="Remember recent conversation" detail="Persist up to 24 recent turns locally. Off means this session only." checked={preferences.rememberConversation} onChange={(value) => {
              if (!value) setConversation([])
              patch({ rememberConversation: value })
            }} />
            {!assistantVisible && <button type="button" className="button primary" onClick={showAssistant}>Restore BRIXY button</button>}
            <div className="setting-block first-run-replay">
              <div>
                <h2>First hello</h2>
                <p className="muted">Status: {firstRun.stage === 'complete' ? 'completed' : firstRun.stage === 'skipped' ? 'skipped' : 'in progress'}. Replay uses the real desktop and never locks other controls.</p>
              </div>
              <button type="button" className="button secondary" onClick={() => {
                showAssistant()
                setFirstRun({ stage: 'new' })
                setAssistant('idle', 'One fresh hello, coming up.')
                scheduleSave()
              }}>Replay BRIXY introduction</button>
            </div>
            {agentStatus.configured && <p className="agent-privacy">NVIDIA's hosted endpoint receives your prompt, recent conversation, app names, selected filenames, window state, approved memory summaries, and recent event types—never virtual file contents.</p>}
            <div className="setting-block">
              <h2>Approved memories</h2>
              {!memories.length && <p className="muted">No patterns remembered yet. Memories require visible user approval.</p>}
              {memories.map((memory) => (
                <article className="memory-row" key={memory.id}>
                  <Brain />
                  <div><strong>{memory.summary}</strong><p>{memory.reason}</p><small>Approved {new Date(memory.approvedAt).toLocaleString()}</small></div>
                  <button type="button" className={`toggle${memory.enabled ? ' on' : ''}`} aria-label={`${memory.enabled ? 'Disable' : 'Enable'} memory`} onClick={() => {
                    toggleMemory(memory.id)
                    scheduleSave()
                  }}><span /></button>
                  <button
                    type="button"
                    className={`icon-button danger${pendingMemoryDelete === memory.id ? ' armed' : ''}`}
                    aria-label={pendingMemoryDelete === memory.id ? 'Confirm delete memory' : 'Delete memory'}
                    onBlur={() => setPendingMemoryDelete(undefined)}
                    onClick={() => {
                      if (pendingMemoryDelete !== memory.id) {
                        setPendingMemoryDelete(memory.id)
                        return
                      }
                      deleteMemory(memory.id)
                      setPendingMemoryDelete(undefined)
                      scheduleSave()
                    }}
                  >{pendingMemoryDelete === memory.id ? <Check /> : <Trash />}</button>
                </article>
              ))}
            </div>
          </>
        )}
        {section === 'permissions' && (
          <>
            <header><p className="eyebrow">CAPABILITY GATES</p><h1>Permissions</h1><p>These gates apply to BRIXY suggestions. Manual OS controls remain available.</p></header>
            <div className="permissions-table">
              {(Object.keys(preferences.permissions) as PermissionKey[]).map((key) => (
                <label key={key}>
                  <span><strong>{key.replace(/([A-Z])/g, ' $1')}</strong><small>BRIXY must respect this setting</small></span>
                  <select name={`permission-${key}`} value={preferences.permissions[key]} onChange={(event) => patchPermission(key, event.target.value as PermissionLevel)}>
                    <option value="ask">Ask every time</option><option value="allow">Allow</option><option value="deny">Deny</option>
                  </select>
                </label>
              ))}
            </div>
          </>
        )}
        {section === 'activity' && (
          <>
            <header><p className="eyebrow">ORDERED EVENT LOG</p><h1>Activity</h1><p>Successful world actions appear here in dispatch order.</p></header>
            <div className="event-log">
              {events.slice().reverse().slice(0, 80).map((event) => (
                <div key={event.id}><time>{new Date(event.at).toLocaleTimeString()}</time><strong>{event.type}</strong><code>{event.id.slice(-8)}</code></div>
              ))}
              {!events.length && <p className="muted">No activity recorded yet.</p>}
            </div>
            <div className="danger-zone">
              <Warning />
              <div><strong>Reset local world</strong><p>Restore seeded files, settings, workspaces, discoveries, and BRIXY’s new-user state. This cannot be undone.</p></div>
              <button type="button" className="button danger" onClick={() => setConfirmReset(true)}>Reset…</button>
            </div>
          </>
        )}
      </section>
      {confirmReset && (
        <div className="inline-dialog reset-dialog" role="dialog" aria-modal="true" aria-labelledby="reset-title">
          <Warning size={26} />
          <h2 id="reset-title">Reset the whole local world?</h2>
          <p>All edits, files, layouts, memories, and discoveries will return to the deterministic seed.</p>
          <div><button type="button" className="button secondary" onClick={() => setConfirmReset(false)}>Cancel</button><button type="button" className="button danger" onClick={resetWorld}>Reset world</button></div>
        </div>
      )}
    </div>
  )
}

function SettingToggle({ icon: Icon, label, detail, checked, onChange }: {
  icon: typeof Eye
  label: string
  detail: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="setting-toggle">
      <Icon />
      <span><strong>{label}</strong><small>{detail}</small></span>
      <input name={label.toLowerCase().replaceAll(' ', '-')} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className={`toggle${checked ? ' on' : ''}`}><span /></span>
    </label>
  )
}

function SettingRange({ label, detail, value, onChange }: {
  label: string
  detail: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="setting-range">
      <span><strong>{label}</strong><small>{detail}</small></span>
      <output>{value}</output>
      <input name={label.toLowerCase()} type="range" min="0" max="100" step="1" value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  )
}
