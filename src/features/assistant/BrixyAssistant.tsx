import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Broom,
  Check,
  CircleNotch,
  ClockCounterClockwise,
  Command,
  Sparkle,
  X,
} from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { BrixyMark } from '../../components/BrixyMark'
import { SquiCircleFilterStatic } from '../../components/ui/skiper-ui/skiper63'
import { SkiperGooeyFilterProvider } from '../../components/ui/skiper-ui/skiper64'
import { askBrixy, getAgentStatus, observeBrixy } from '../../core/agent'
import { approveAssistantPermission } from '../../core/assistant'
import {
  approveAssistantMemory,
  applyCleanup,
  buildCleanupProposal,
  launchFirstRunWorkspace,
  offerFirstRunMemory,
  openApp,
  recordEvent,
  scheduleSave,
  setFirstRunStage,
  undoLast,
  viewFolder,
} from '../../core/runtime'
import { IDS } from '../../core/seed'
import { useFilesStore } from '../../core/stores/files'
import { useSystemStore } from '../../core/stores/system'
import { useWindowsStore } from '../../core/stores/windows'
import type { AssistantProposal } from '../../core/types'
import { APP_META } from '../desktop/appMeta'

function CleanupDialog({ proposal }: { proposal: AssistantProposal }) {
  const nodes = useFilesStore((state) => state.nodes)
  const setProposal = useSystemStore((state) => state.setProposal)
  const [moves, setMoves] = useState(() => proposal.moves ?? [])
  const enabledCount = moves.filter((move) => move.enabled).length
  const stopReview = () => {
    setProposal(undefined)
    const firstRun = useSystemStore.getState().firstRun
    if (firstRun.stage === 'cleanup') setFirstRunStage('skipped')
  }

  return (
    <div className="dialog-scrim" role="presentation">
      <section className="system-dialog cleanup-dialog" role="dialog" aria-modal="true" aria-labelledby="cleanup-title">
        <header>
          <div><p className="eyebrow">BRIXY / REVIEW FIRST</p><h2 id="cleanup-title">{proposal.title}</h2></div>
          <button className="icon-button" type="button" aria-label="Close cleanup review" onClick={stopReview}><X /></button>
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
          <aside className="dialog-note"><Sparkle /><span>Duplicates and DO_NOT_SORT.dat stay in Downloads.</span></aside>
        )}
        <footer>
          <button type="button" className="button secondary" onClick={stopReview}>Keep everything</button>
          <button type="button" className="button primary" disabled={enabledCount === 0} onClick={() => applyCleanup({ ...proposal, moves })}><Check />Move {enabledCount} items</button>
        </footer>
      </section>
    </div>
  )
}

function MemoryDialog({ proposal }: { proposal: AssistantProposal }) {
  const setProposal = useSystemStore((state) => state.setProposal)
  const [summary, setSummary] = useState(proposal.memorySummary ?? '')
  const finishWithoutMemory = () => {
    setProposal(undefined)
    if (useSystemStore.getState().firstRun.stage === 'memory') {
      setFirstRunStage('complete')
      useSystemStore.getState().setAssistant('success', 'No memory saved. I’ll learn from what you do instead.')
    }
  }

  return (
    <div className="dialog-scrim" role="presentation">
      <section className="system-dialog memory-dialog" role="dialog" aria-modal="true" aria-labelledby="memory-title">
        <header>
          <div><p className="eyebrow">BRIXY / EXPLICIT MEMORY</p><h2 id="memory-title">{proposal.title}</h2></div>
          <button className="icon-button" type="button" aria-label="Close memory review" onClick={finishWithoutMemory}><X /></button>
        </header>
        <p>{proposal.summary}</p>
        <label className="memory-editor">
          <span>What BRIXY may remember</span>
          <textarea name="approved-memory" autoComplete="off" value={summary} maxLength={240} onChange={(event) => setSummary(event.target.value)} />
        </label>
        <aside className="dialog-note"><Brain /><span>This stays local. Disable or delete it anytime in Settings.</span></aside>
        <footer>
          <button type="button" className="button secondary" onClick={finishWithoutMemory}>Do not remember</button>
          <button type="button" className="button primary" disabled={!summary.trim()} onClick={() => approveAssistantMemory(proposal, summary)}><Check />Approve memory</button>
        </footer>
      </section>
    </div>
  )
}

function PermissionDialog({ proposal }: { proposal: AssistantProposal }) {
  const setProposal = useSystemStore((state) => state.setProposal)
  const cancel = () => {
    setProposal(undefined)
    useSystemStore.getState().setAssistant('idle', 'Cancelled. Nothing changed.')
  }

  return (
    <div className="dialog-scrim" role="presentation">
      <section className="system-dialog permission-dialog" role="dialog" aria-modal="true" aria-labelledby="permission-title">
        <header>
          <div><p className="eyebrow">BRIXY / ALLOW ONCE</p><h2 id="permission-title">{proposal.title}</h2></div>
          <button className="icon-button" type="button" aria-label="Close permission request" onClick={cancel}><X /></button>
        </header>
        <p>{proposal.summary}</p>
        <aside className="dialog-note"><Command /><span>Your “Ask every time” setting will stay unchanged.</span></aside>
        <footer>
          <button type="button" className="button secondary" onClick={cancel}>Cancel</button>
          <button type="button" className="button primary" onClick={() => approveAssistantPermission(proposal)}><Check />Allow once</button>
        </footer>
      </section>
    </div>
  )
}

const DESKTOP_ANCHORS = [IDS.downloads, IDS.documents, IDS.music, IDS.trash]

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value))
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
  const reducedMotion = useSystemStore((store) => store.preferences.reducedMotion)
  const bootedBefore = useSystemStore((store) => store.bootedBefore)
  const firstRun = useSystemStore((store) => store.firstRun)
  const dismiss = useSystemStore((store) => store.dismissAssistant)
  const nodes = useFilesStore((store) => store.nodes)
  const selectedIds = useFilesStore((store) => store.selectedIds)
  const currentFolderId = useFilesStore((store) => store.currentFolderId)
  const windows = useWindowsStore((store) => store.windows)
  const activeWindowId = useWindowsStore((store) => store.activeWindowId)
  const [expanded, setExpanded] = useState(false)
  const [view, setView] = useState<'context' | 'history'>('context')
  const [input, setInput] = useState('')
  const [source, setSource] = useState<'nvidia' | 'local'>('local')
  const [streamingReply, setStreamingReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [nudgeVisible, setNudgeVisible] = useState(false)
  const [viewport, setViewport] = useState(() => ({ width: globalThis.innerWidth, height: globalThis.innerHeight }))
  const lastObservationAt = useRef(0)
  const lastObservedEvent = useRef('')
  const previousActiveWindow = useRef(activeWindowId)

  const activeWindow = windows.find((window) => window.id === activeWindowId && !window.minimized)
  const selectedNode = selectedIds.map((id) => nodes[id]).find(Boolean)
  const cleanupMoveCount = buildCleanupProposal().moves?.length ?? 0

  useEffect(() => {
    const updateViewport = () => setViewport({ width: globalThis.innerWidth, height: globalThis.innerHeight })
    globalThis.addEventListener('resize', updateViewport)
    return () => globalThis.removeEventListener('resize', updateViewport)
  }, [])

  useEffect(() => {
    if (!bootedBefore || firstRun.stage !== 'new' || !visible) return
    const timer = globalThis.setTimeout(() => {
      setFirstRunStage('offered')
      useSystemStore.getState().setAssistant(
        'observing',
        'New desk, new person. Want the thirty-second useful bit, or should I stop hovering?',
      )
      setView('context')
      setExpanded(true)
    }, reducedMotion ? 120 : 950)
    return () => globalThis.clearTimeout(timer)
  }, [bootedBefore, firstRun.stage, reducedMotion, visible])

  useEffect(() => {
    if (firstRun.stage !== 'offered' || !expanded) return
    const timer = globalThis.setTimeout(() => {
      if (useSystemStore.getState().firstRun.stage !== 'offered') return
      setFirstRunStage('skipped')
      useSystemStore.getState().setAssistant('idle', 'I’m nearby if the fiddly bit wins.')
      setExpanded(false)
    }, 14_000)
    return () => globalThis.clearTimeout(timer)
  }, [expanded, firstRun.stage])

  useEffect(() => {
    if (previousActiveWindow.current !== activeWindowId) {
      setExpanded(false)
      setNudgeVisible(false)
      setView('context')
      if (useSystemStore.getState().firstRun.stage === 'offered') setFirstRunStage('skipped')
      previousActiveWindow.current = activeWindowId
    }
  }, [activeWindowId])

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

  useEffect(() => {
    if (expanded || state === 'idle') {
      setNudgeVisible(false)
      return
    }
    setNudgeVisible(true)
    const timer = globalThis.setTimeout(() => setNudgeVisible(false), state === 'failure' ? 9_000 : 6_500)
    return () => globalThis.clearTimeout(timer)
  }, [expanded, message, state])

  const anchor = useMemo(() => {
    const width = viewport.width || 1280
    const height = viewport.height || 800
    if (firstRun.stage === 'offered') {
      return {
        kind: 'encounter' as const,
        side: 'left' as const,
        x: width - 126,
        y: clamp(Math.round(height * 0.38), 120, height - 190),
      }
    }
    if (activeWindow) {
      const residentWidth = 80
      const rightX = activeWindow.x + activeWindow.width + 8
      const fitsRight = rightX + residentWidth <= width - 8
      const side = fitsRight ? 'left' : 'right'
      return {
        kind: 'window' as const,
        side,
        x: fitsRight ? rightX : clamp(activeWindow.x - residentWidth - 8, 8, width - residentWidth - 8),
        y: clamp(activeWindow.y + 42, 36, height - 172),
      }
    }
    const desktopIndex = selectedNode ? DESKTOP_ANCHORS.findIndex((id) => id === selectedNode.id) : -1
    if (desktopIndex >= 0) {
      return { kind: 'object' as const, side: 'right' as const, x: 104, y: 28 + desktopIndex * 96 }
    }
    return { kind: 'desktop' as const, side: 'left' as const, x: width - 108, y: height - 190 }
  }, [activeWindow, firstRun.stage, selectedNode, viewport])

  const context = useMemo(() => {
    const label = activeWindow ? APP_META[activeWindow.appId].label : selectedNode ? 'Desktop item' : 'Desktop'
    const title = selectedNode?.name ?? activeWindow?.title ?? 'Your desktop'
    const actions: Array<{ label: string; command: string; icon: typeof Broom }> = []

    if (firstRun.stage === 'offered') {
      return {
        label: 'First hello',
        title: 'No forms. Just the real desk.',
        actions: [
          { label: 'Show me the useful bit', command: 'first-run:accept', icon: Sparkle },
          { label: 'Let me explore', command: 'first-run:skip', icon: ArrowRight },
        ],
      }
    }
    if (firstRun.stage === 'downloads') {
      return {
        label: 'Downloads',
        title: 'That folder has fourteen opinions.',
        actions: [
          { label: 'Open Downloads', command: 'first-run:open-downloads', icon: Broom },
          { label: 'Leave me to it', command: 'first-run:skip', icon: ArrowRight },
        ],
      }
    }
    if (firstRun.stage === 'cleanup') {
      return {
        label: 'Downloads',
        title: cleanupMoveCount > 0 ? 'The twins stay. The safe files can move.' : 'Nothing here has a safe automatic move.',
        actions: [
          cleanupMoveCount > 0
            ? { label: `Review ${cleanupMoveCount} safe move${cleanupMoveCount === 1 ? '' : 's'}`, command: 'clean Downloads', icon: Broom }
            : { label: 'Continue without cleanup', command: 'first-run:workspace', icon: Check },
          { label: 'Not now', command: 'first-run:skip', icon: ArrowRight },
        ],
      }
    }
    if (firstRun.stage === 'undo') {
      return {
        label: 'Downloads',
        title: 'Nothing BRIXY moves is a trapdoor.',
        actions: [
          { label: 'Undo the cleanup', command: 'first-run:undo', icon: ClockCounterClockwise },
          { label: 'Keep the cleanup', command: 'first-run:workspace', icon: Check },
        ],
      }
    }
    if (firstRun.stage === 'workspace') {
      return {
        label: 'Your next move',
        title: 'What should this desk help with?',
        actions: [
          { label: 'Make something', command: 'first-run:create', icon: Sparkle },
          { label: 'Keep organizing', command: 'first-run:organize', icon: Broom },
        ],
      }
    }
    if (firstRun.stage === 'memory') {
      return {
        label: 'Workspace',
        title: 'This layout can stay a one-off.',
        actions: [
          { label: 'Remember this setup', command: 'first-run:remember', icon: Brain },
          { label: 'Not now', command: 'first-run:complete', icon: ArrowRight },
        ],
      }
    }

    if (currentFolderId === IDS.downloads || selectedNode?.id === IDS.downloads) {
      actions.push({ label: 'Tidy Downloads', command: 'clean Downloads', icon: Broom })
    }
    if (selectedNode && selectedNode.id !== IDS.downloads) {
      actions.push({ label: 'Explain this', command: 'explain selected file', icon: Sparkle })
    }
    if (activeWindow?.appId === 'music') {
      actions.push({ label: 'Show recent activity', command: 'what changed?', icon: ClockCounterClockwise })
    }
    if (actions.length < 2 && !activeWindow) {
      actions.push({ label: 'Arrange Late Shift', command: 'open Late Shift', icon: Sparkle })
    }
    if (actions.length < 2) {
      actions.push({ label: 'What changed?', command: 'what changed?', icon: ClockCounterClockwise })
    }
    if (actions.length < 3) {
      actions.push({ label: 'Undo last move', command: 'undo', icon: ClockCounterClockwise })
    }
    return { label, title, actions: actions.slice(0, 3) }
  }, [activeWindow, cleanupMoveCount, currentFolderId, firstRun.stage, selectedNode])

  const runContextAction = (command: string) => {
    if (command === 'first-run:accept') {
      setFirstRunStage('downloads')
      useFilesStore.getState().select([IDS.downloads])
      useSystemStore.getState().setAssistant('observing', 'Downloads is over there. Open it yourself—or ask me to.')
      setExpanded(false)
      return
    }
    if (command === 'first-run:skip') {
      setFirstRunStage('skipped')
      useSystemStore.getState().setAssistant('idle', 'Perfect. I’ll stay out of the way until asked.')
      setExpanded(false)
      return
    }
    if (command === 'first-run:open-downloads') {
      openApp('explorer', { nodeId: IDS.downloads })
      viewFolder(IDS.downloads)
      return
    }
    if (command === 'first-run:undo') {
      undoLast()
      return
    }
    if (command === 'first-run:workspace') {
      setFirstRunStage('workspace')
      useSystemStore.getState().setAssistant('observing', 'Kept. What should the desk help with next?')
      return
    }
    if (command === 'first-run:create' || command === 'first-run:organize') {
      launchFirstRunWorkspace(command.endsWith('create') ? 'create' : 'organize')
      return
    }
    if (command === 'first-run:remember') {
      offerFirstRunMemory()
      return
    }
    if (command === 'first-run:complete') {
      setFirstRunStage('complete')
      useSystemStore.getState().setAssistant('success', 'No memory saved. I’ll learn from what you do instead.')
      setExpanded(false)
      return
    }
    void run(command)
  }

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

  const closePanel = () => {
    const stage = useSystemStore.getState().firstRun.stage
    if (!['new', 'complete', 'skipped'].includes(stage)) setFirstRunStage('skipped')
    setExpanded(false)
  }

  const openResident = () => {
    setView('context')
    setExpanded(true)
  }

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.div
            className="brixy-resident"
            data-anchor={anchor.kind}
            data-side={anchor.side}
            initial={{ opacity: 0, x: anchor.x, y: anchor.y + 14 }}
            animate={{ opacity: 1, x: anchor.x, y: anchor.y }}
            exit={{ opacity: 0, x: anchor.x, y: anchor.y + 10 }}
            transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 250, damping: 28, mass: 0.76 }}
          >
            <SquiCircleFilterStatic />
            <SkiperGooeyFilterProvider />
            <span className="brixy-tether" aria-hidden="true" />
            <AnimatePresence>
              {nudgeVisible && (
                <motion.button
                  type="button"
                  className="brixy-nudge"
                  aria-label={`Open BRIXY: ${message}`}
                  initial={{ opacity: 0, scale: 0.94, x: anchor.side === 'left' ? 8 : -8 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.96, pointerEvents: 'none' }}
                  onClick={openResident}
                >
                  <span>{state}</span>
                  <strong>{message}</strong>
                </motion.button>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {expanded && (
                <motion.aside
                  className="brixy-context-card"
                  aria-label="BRIXY assistant"
                  aria-busy={busy}
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97, pointerEvents: 'none' }}
                  transition={{ type: 'spring', stiffness: 430, damping: 34 }}
                >
                  {view === 'context' ? (
                    <>
                      <header className="brixy-context-header">
                        <span><small>WITH {context.label.toUpperCase()}</small><strong>{context.title}</strong></span>
                        <span className="brixy-card-actions">
                          <button type="button" aria-label="Open BRIXY history" onClick={() => setView('history')}><ClockCounterClockwise /></button>
                          <button type="button" aria-label="Close BRIXY panel" onClick={closePanel}><X /></button>
                        </span>
                      </header>
                      <div className="brixy-context-body">
                        <div className="brixy-current-note" aria-live="polite">
                          <span><i className={`brixy-state-dot state-${state}`} />{busy ? 'working here' : state}</span>
                          <p>{streamingReply || message}</p>
                        </div>
                        <div className="brixy-context-actions" aria-label="Contextual BRIXY actions">
                          {context.actions.map(({ label, command, icon: Icon }) => (
                            <button type="button" key={command} disabled={busy} onClick={() => runContextAction(command)}><Icon weight="duotone" /><span>{label}</span><ArrowRight /></button>
                          ))}
                        </div>
                        <form className="brixy-task-line" onSubmit={submit}>
                          <Command size={16} />
                          <label className="sr-only" htmlFor="brixy-command">Ask BRIXY to act</label>
                          <input
                            id="brixy-command"
                            value={input}
                            onChange={(event) => setInput(event.target.value)}
                            name="brixy-command"
                            autoComplete="off"
                            placeholder="Describe a move or thought…"
                            disabled={busy}
                          />
                          <button type="submit" aria-label="Send command" disabled={busy || !input.trim()}>{busy ? <CircleNotch className="spin" /> : <ArrowRight />}</button>
                        </form>
                        {state === 'success' && firstRun.stage !== 'workspace' && <button className="undo-inline" type="button" onClick={undoLast}>Undo that move</button>}
                      </div>
                    </>
                  ) : (
                    <>
                      <header className="brixy-context-header history-header">
                        <button type="button" aria-label="Back to BRIXY context" onClick={() => setView('context')}><ArrowLeft /></button>
                        <span><small>SECONDARY VIEW</small><strong>History</strong></span>
                        <button type="button" aria-label="Close BRIXY panel" onClick={closePanel}><X /></button>
                      </header>
                      <div className="brixy-history">
                        <div className="brixy-model-line"><span className={`brixy-state-dot state-${state}`} /><strong>{source === 'nvidia' ? 'Nemotron Super' : 'Local rules'}</strong><small>{source === 'nvidia' ? 'Hosted conversation' : 'Deterministic fallback'}</small></div>
                        <div className="brixy-history-list">
                          {conversation.length === 0
                            ? <p>No conversation yet. BRIXY’s actions still appear in Fogdeck’s event log.</p>
                            : conversation.slice(-10).map((turn) => <article data-role={turn.role} key={`${turn.role}-${turn.at}`}><small>{turn.role === 'user' ? 'YOU' : 'BRIXY'}</small><p>{turn.content}</p></article>)}
                        </div>
                      </div>
                    </>
                  )}
                </motion.aside>
              )}
            </AnimatePresence>

            <motion.button
              type="button"
              className="brixy-trigger"
              aria-label={expanded ? 'Collapse BRIXY' : 'Open BRIXY'}
              aria-expanded={expanded}
              data-state={state}
              onClick={() => expanded ? closePanel() : openResident()}
              whileHover={{ y: -4, rotate: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            >
              <span className="brixy-squircle-shell" aria-hidden="true" />
              <span className="brixy-fluid-shell" aria-hidden="true"><i /><i /></span>
              <BrixyMark state={state} decorative size={52} />
              <span className="brixy-trigger-status" aria-hidden="true">{state === 'thinking' ? '…' : ''}</span>
              <span className="brixy-trigger-label">BRIXY</span>
            </motion.button>
            <button
              type="button"
              className="brixy-dismiss-button"
              aria-label="Dismiss BRIXY"
              title="Dismiss BRIXY"
              onClick={dismissAssistant}
            ><X /></button>
          </motion.div>
        )}
      </AnimatePresence>
      {proposal?.kind === 'cleanup' && <CleanupDialog proposal={proposal} />}
      {proposal?.kind === 'memory' && <MemoryDialog proposal={proposal} />}
      {proposal?.kind === 'permission' && <PermissionDialog proposal={proposal} />}
    </>
  )
}
