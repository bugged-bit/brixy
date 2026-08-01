import {
  ArrowRight,
  Brain,
  Check,
  CircleNotch,
  Command,
  Minus,
  Sparkle,
  X,
} from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { BrixyMark } from '../../components/BrixyMark'
import { SquiCircleFilterStatic } from '../../components/ui/skiper-ui/skiper63'
import { SkiperGooeyFilterProvider } from '../../components/ui/skiper-ui/skiper64'
import { askBrixy, getAgentStatus, observeBrixy } from '../../core/agent'
import { approveAssistantMemory, applyCleanup, recordEvent, scheduleSave, undoLast } from '../../core/runtime'
import { useFilesStore } from '../../core/stores/files'
import { useSystemStore } from '../../core/stores/system'
import type { AssistantProposal } from '../../core/types'

function CleanupDialog({ proposal }: { proposal: AssistantProposal }) {
  const nodes = useFilesStore((state) => state.nodes)
  const setProposal = useSystemStore((state) => state.setProposal)
  const [moves, setMoves] = useState(() => proposal.moves ?? [])

  const approve = () => applyCleanup({ ...proposal, moves })
  const enabledCount = moves.filter((move) => move.enabled).length

  return (
    <div className="dialog-scrim" role="presentation">
      <section className="system-dialog cleanup-dialog" role="dialog" aria-modal="true" aria-labelledby="cleanup-title">
        <header>
          <div>
            <p className="eyebrow">REVIEW / NO CHANGES YET</p>
            <h2 id="cleanup-title">{proposal.title}</h2>
          </div>
          <button className="icon-button" type="button" aria-label="Close cleanup review" onClick={() => setProposal(undefined)}><X /></button>
        </header>
        <p>{proposal.summary}</p>
        <div className="cleanup-list">
          {moves.map((move) => (
            <label key={move.nodeId}>
              <input
                type="checkbox"
                checked={move.enabled}
                onChange={() => setMoves((current) => current.map((item) =>
                  item.nodeId === move.nodeId ? { ...item, enabled: !item.enabled } : item,
                ))}
              />
              <span className="file-kind">{nodes[move.nodeId]?.kind === 'folder' ? 'DIR' : 'FILE'}</span>
              <strong>{nodes[move.nodeId]?.name}</strong>
              <ArrowRight />
              <span>{nodes[move.targetFolderId]?.name}</span>
            </label>
          ))}
        </div>
        {proposal.title === 'Clean Downloads' && (
          <aside className="dialog-note">
            <Sparkle />
            <span>Duplicates and DO_NOT_SORT.dat stay in Downloads.</span>
          </aside>
        )}
        <footer>
          <button type="button" className="button secondary" onClick={() => setProposal(undefined)}>Keep everything</button>
          <button type="button" className="button primary" disabled={enabledCount === 0} onClick={approve}><Check />Move {enabledCount} items</button>
        </footer>
      </section>
    </div>
  )
}

function MemoryDialog({ proposal }: { proposal: AssistantProposal }) {
  const setProposal = useSystemStore((state) => state.setProposal)
  const [summary, setSummary] = useState(proposal.memorySummary ?? '')

  return (
    <div className="dialog-scrim" role="presentation">
      <section className="system-dialog memory-dialog" role="dialog" aria-modal="true" aria-labelledby="memory-title">
        <header>
          <div>
            <p className="eyebrow">EXPLICIT MEMORY / REVIEW</p>
            <h2 id="memory-title">{proposal.title}</h2>
          </div>
          <button className="icon-button" type="button" aria-label="Close memory review" onClick={() => setProposal(undefined)}><X /></button>
        </header>
        <p>{proposal.summary}</p>
        <label className="memory-editor">
          <span>What BRIXY may remember</span>
          <textarea name="approved-memory" autoComplete="off" value={summary} maxLength={240} onChange={(event) => setSummary(event.target.value)} />
        </label>
        <aside className="dialog-note"><Brain /><span>This memory stays local. Disable or delete it anytime in Settings.</span></aside>
        <footer>
          <button type="button" className="button secondary" onClick={() => setProposal(undefined)}>Do not remember</button>
          <button type="button" className="button primary" disabled={!summary.trim()} onClick={() => approveAssistantMemory(proposal, summary)}><Check />Approve memory</button>
        </footer>
      </section>
    </div>
  )
}

export function BrixyAssistant() {
  const visible = useSystemStore((state) => state.assistantVisible)
  const state = useSystemStore((store) => store.assistantState)
  const message = useSystemStore((store) => store.assistantMessage)
  const proposal = useSystemStore((store) => store.proposal)
  const conversation = useSystemStore((store) => store.conversation)
  const setConversation = useSystemStore((store) => store.setConversation)
  const events = useSystemStore((store) => store.events)
  const initiative = useSystemStore((store) => store.preferences.initiative)
  const dismiss = useSystemStore((store) => store.dismissAssistant)
  const [expanded, setExpanded] = useState(false)
  const [input, setInput] = useState('')
  const [source, setSource] = useState<'nvidia' | 'local'>('local')
  const [streamingReply, setStreamingReply] = useState('')
  const [busy, setBusy] = useState(false)
  const lastObservationAt = useRef(0)
  const lastObservedEvent = useRef('')

  useEffect(() => {
    void getAgentStatus().then((status) => {
      if (status.configured) setSource('nvidia')
    })
  }, [])

  useEffect(() => {
    const latest = events.at(-1)
    if (source !== 'nvidia' || !latest || initiative !== 'standard' || !visible || lastObservedEvent.current === latest.id) return
    if (!['folder.viewed', 'workspace.launched', 'music.started', 'file.moved', 'pattern.repeated'].includes(latest.type)) return
    if (Date.now() - lastObservationAt.current < 90_000) return
    lastObservedEvent.current = latest.id
    const timer = globalThis.setTimeout(() => {
      const currentState = useSystemStore.getState().assistantState
      if (currentState === 'thinking' || currentState === 'working') return
      lastObservationAt.current = Date.now()
      void observeBrixy(latest.type, (partial) => useSystemStore.getState().setAssistant('observing', partial))
        .then((turn) => {
          if (turn) setSource('nvidia')
        })
    }, 8_000)
    return () => globalThis.clearTimeout(timer)
  }, [events, initiative, source, visible])

  const run = async (request: string) => {
    const clean = request.trim()
    if (!clean || busy) return
    setBusy(true)
    const nextHistory = [...conversation, { role: 'user' as const, content: clean, at: new Date().toISOString() }].slice(-24)
    setConversation(nextHistory)
    scheduleSave()
    setInput('')
    setStreamingReply('')
    try {
      const turn = await askBrixy(clean, conversation, setStreamingReply)
      setSource(turn.source)
      setStreamingReply('')
      setConversation([...nextHistory, { role: 'assistant' as const, content: turn.reply, at: new Date().toISOString() }].slice(-24))
      scheduleSave()
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(input)
  }

  const dismissAssistant = () => {
    dismiss()
    recordEvent({ type: 'brixy.dismissed' })
    scheduleSave()
  }

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.div
            className="brixy-resident"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
          >
            <SquiCircleFilterStatic />
            <SkiperGooeyFilterProvider />
            <AnimatePresence>
              {expanded && (
                <motion.aside
                  className="brixy-panel"
                  aria-label="BRIXY assistant"
                  aria-busy={busy}
                  initial={{ opacity: 0, y: 10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  transition={{ type: 'spring', stiffness: 430, damping: 34 }}
                >
                  <header className="brixy-header">
                    <span className="brixy-title"><BrixyMark state={state} decorative size={32} /><span><strong>BRIXY</strong><small>{source === 'nvidia' ? 'NVIDIA / SUPER' : 'LOCAL / READY'}</small></span></span>
                    <span className="brixy-window-actions">
                      <button type="button" aria-label="Collapse BRIXY" onClick={() => setExpanded(false)}><Minus /></button>
                      <button type="button" aria-label="Dismiss BRIXY" onClick={dismissAssistant}><X /></button>
                    </span>
                  </header>
                  <div className="brixy-content">
                    <div className="brixy-conversation" aria-live="polite">
                      {conversation.length === 0 && !streamingReply
                        ? <p className="brixy-reply">{message}</p>
                        : <>
                            {conversation.slice(-5).map((turn) => <p className={`brixy-turn ${turn.role}`} key={`${turn.role}-${turn.at}`}>{turn.content}</p>)}
                            {streamingReply && <p className="brixy-turn assistant streaming">{streamingReply}<span className="blink">_</span></p>}
                          </>}
                    </div>
                    <div className="brixy-state-line"><span className={`brixy-state-dot state-${state}`} /><span>{state}</span></div>
                    <div className="brixy-suggestions">
                      {['clean Downloads', 'open Late Shift', 'what changed?', 'undo'].map((suggestion) => (
                        <button type="button" key={suggestion} disabled={busy} onClick={() => void run(suggestion)}>{suggestion}</button>
                      ))}
                    </div>
                    <form onSubmit={submit}>
                      <Command size={16} />
                      <label className="sr-only" htmlFor="brixy-command">Ask BRIXY to act</label>
                      <input
                        id="brixy-command"
                        value={input}
                        onChange={(event) => setInput(event.target.value)}
                        name="brixy-command"
                        autoComplete="off"
                        placeholder="Ask BRIXY anything…"
                        disabled={busy}
                      />
                      <button type="submit" aria-label="Send command" disabled={busy || !input.trim()}>{busy ? <CircleNotch className="spin" /> : <ArrowRight />}</button>
                    </form>
                    {state === 'success' && <button className="undo-inline" type="button" onClick={undoLast}>Undo last action</button>}
                  </div>
                </motion.aside>
              )}
            </AnimatePresence>
            <motion.button
              type="button"
              className="brixy-trigger"
              aria-label={expanded ? 'Collapse BRIXY' : 'Open BRIXY'}
              aria-expanded={expanded}
              data-state={state}
              onClick={() => setExpanded((open) => !open)}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            >
              <span className="brixy-squircle-shell" aria-hidden="true" />
              <span className="brixy-fluid-shell" aria-hidden="true"><i /><i /></span>
              <BrixyMark state={state} decorative size={52} />
              <span className="brixy-trigger-status" aria-hidden="true">{state === 'thinking' ? '…' : ''}</span>
              <span className="brixy-trigger-label">BRIXY</span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
      {proposal?.kind === 'cleanup' && <CleanupDialog proposal={proposal} />}
      {proposal?.kind === 'memory' && <MemoryDialog proposal={proposal} />}
    </>
  )
}
