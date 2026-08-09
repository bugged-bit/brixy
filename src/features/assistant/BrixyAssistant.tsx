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
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { BrixyMark } from '../../components/BrixyMark'
import { SquiCircleFilterStatic } from '../../components/ui/skiper-ui/skiper63'
import { SkiperGooeyFilterProvider } from '../../components/ui/skiper-ui/skiper64'
import { askBrixy, getAgentStatus, observeBrixy, planGuide } from '../../core/agent'
import { approveAssistantPermission, handleAssistantCommand } from '../../core/assistant'
import {
  completeGuideTarget,
  GUIDE_LABELS,
  GUIDE_TARGET_COMPLETE_EVENT,
  guideDiscovery,
  localGuidePlan,
} from '../../core/guides'
import {
  approveAssistantMemory,
  applyCleanup,
  dispatchWorldAction,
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
import type { AssistantProposal, GuideId, GuideTargetId } from '../../core/types'
import { APP_META } from '../desktop/appMeta'
import { GuideSpotlight } from './GuideSpotlight'

function CleanupDialog({ proposal }: { proposal: AssistantProposal }) {
  const nodes = useFilesStore((state) => state.nodes)
  const setProposal = useSystemStore((state) => state.setProposal)
  const guideSession = useSystemStore((state) => state.guideSession)
  const setGuideSession = useSystemStore((state) => state.setGuideSession)
  const discover = useSystemStore((state) => state.discover)
  const [moves, setMoves] = useState(() => proposal.moves ?? [])
  const enabledCount = moves.filter((move) => move.enabled).length
  const stopReview = () => {
    setProposal(undefined)
    if (guideSession?.guideId === 'downloads-cleanup') {
      discover(guideDiscovery('downloads-cleanup', 'dismissed'))
      setGuideSession(undefined)
    }
    useSystemStore.getState().setAssistant('idle', 'Nothing moved. Ask again whenever you want a hand.')
    scheduleSave()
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
          {moves.map((move, index) => (
            <label key={move.nodeId}>
              <input
                type="checkbox"
                data-brixy-target={index === 0 ? 'cleanup.exclude' : undefined}
                checked={move.enabled}
                onChange={() => {
                  setMoves((current) => current.map((item) =>
                    item.nodeId === move.nodeId ? { ...item, enabled: !item.enabled } : item,
                  ))
                  if (index === 0) completeGuideTarget('cleanup.exclude')
                }}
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
          <button
            type="button"
            className="button primary"
            data-brixy-target="cleanup.apply"
            disabled={enabledCount === 0}
            onClick={() => applyCleanup({ ...proposal, moves })}
          ><Check />Move {enabledCount} items</button>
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
    useSystemStore.getState().setAssistant('success', 'Kept as a one-off. Nothing was remembered.')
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
const NEXT_GUIDE: Record<GuideId, GuideId | undefined> = {
  'downloads-cleanup': 'notes-basics',
  'notes-basics': 'workspace-setup',
  'workspace-setup': undefined,
}

const FIRST_USE_HINTS: Partial<Record<string, string>> = {
  music: 'Playback waits for your click. Browsers are strict about surprise audio; honestly, fair.',
  browser: 'This browser only opens the tiny local brixy:// web. Nothing here tracks you.',
  terminal: 'Type help for the safe local commands. This shell cannot reach your real computer.',
  settings: 'You control my initiative, permissions, memory, voice, and whether I appear at all.',
}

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
  const discoveries = useSystemStore((store) => store.discoveries)
  const discover = useSystemStore((store) => store.discover)
  const initiative = useSystemStore((store) => store.preferences.initiative)
  const reducedMotion = useSystemStore((store) => store.preferences.reducedMotion)
  const bootedBefore = useSystemStore((store) => store.bootedBefore)
  const firstRun = useSystemStore((store) => store.firstRun)
  const guideSession = useSystemStore((store) => store.guideSession)
  const setGuideSession = useSystemStore((store) => store.setGuideSession)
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
  const [guideOffer, setGuideOffer] = useState<GuideId>()
  const [delegatedGuide, setDelegatedGuide] = useState<GuideId>()
  const [completedTargets, setCompletedTargets] = useState<GuideTargetId[]>([])
  const [viewport, setViewport] = useState(() => ({ width: globalThis.innerWidth, height: globalThis.innerHeight }))
  const lastObservationAt = useRef(0)
  const lastObservedEvent = useRef('')
  const previousActiveWindow = useRef(activeWindowId)

  const activeWindow = windows.find((window) => window.id === activeWindowId && !window.minimized)
  const selectedNode = selectedIds.map((id) => nodes[id]).find(Boolean)
  const guideStep = guideSession?.steps[guideSession.stepIndex]

  const finishGuide = useCallback((guideId: GuideId, nextSource?: 'nvidia' | 'local') => {
    discover(guideDiscovery(guideId, 'completed'))
    setSource(nextSource ?? guideSession?.source ?? 'local')
    setGuideSession(undefined)
    setDelegatedGuide(undefined)
    setCompletedTargets([])
    const next = NEXT_GUIDE[guideId]
    if (next) {
      setGuideOffer(next)
      useSystemStore.getState().setAssistant(
        'success',
        guideId === 'downloads-cleanup'
          ? 'Done. You reviewed every move, and Undo is waiting if you want it. Ready to make a note?'
          : 'Saved locally. Next, I can show you how a whole working desk comes back at once.',
      )
    } else {
      setGuideOffer(undefined)
      if (useSystemStore.getState().firstRun.stage === 'offered') setFirstRunStage('complete')
      useSystemStore.getState().setAssistant('success', 'That is the useful bit. I will stay nearby, not in the way.')
    }
    setView('context')
    setExpanded(true)
    scheduleSave()
  }, [discover, guideSession?.source, setGuideSession])

  const stopGuide = useCallback(() => {
    const session = useSystemStore.getState().guideSession
    if (session) discover(guideDiscovery(session.guideId, 'dismissed'))
    setGuideSession(undefined)
    setGuideOffer(undefined)
    setDelegatedGuide(undefined)
    setCompletedTargets([])
    if (useSystemStore.getState().firstRun.stage === 'offered') setFirstRunStage('skipped')
    useSystemStore.getState().setAssistant('idle', 'Guide stopped. Ask again whenever you want a hand.')
    setExpanded(false)
    scheduleSave()
  }, [discover, setGuideSession])

  const startGuide = async (guideId: GuideId) => {
    if (busy) return
    setBusy(true)
    setCompletedTargets([])
    setGuideOffer(undefined)
    useSystemStore.getState().setAssistant('thinking', 'Finding the shortest useful route.')
    try {
      const plan = await planGuide(guideId)
      setSource(plan.source)
      setGuideSession({ ...plan, stepIndex: 0, startedAt: new Date().toISOString() })
      useSystemStore.getState().setAssistant('observing', plan.steps[0].instruction)
      setExpanded(false)
    } finally {
      setBusy(false)
    }
  }

  const doGuide = (guideId: GuideId) => {
    setGuideOffer(undefined)
    if (guideId === 'downloads-cleanup') {
      openApp('explorer', { nodeId: IDS.downloads })
      viewFolder(IDS.downloads)
      const result = handleAssistantCommand('clean Downloads')
      if (result.ok) {
        const plan = localGuidePlan(guideId)
        setCompletedTargets([])
        setGuideSession({ ...plan, steps: plan.steps.filter((step) => step.targetId === 'cleanup.apply'), stepIndex: 0, startedAt: new Date().toISOString() })
        setExpanded(false)
      }
      return
    }
    if (guideId === 'notes-basics') {
      const created = dispatchWorldAction({
        type: 'file.create',
        parentId: IDS.notes,
        name: `guided note ${new Date().toISOString().slice(11, 16).replace(':', '')}.txt`,
        mimeType: 'text/plain',
      })
      if (created.ok && typeof created.value === 'object' && created.value && 'id' in created.value) {
        openApp('notes', { nodeId: String(created.value.id) })
        const plan = localGuidePlan(guideId)
        setCompletedTargets([])
        setGuideSession({ ...plan, steps: plan.steps.filter((step) => step.targetId === 'notes.editor'), stepIndex: 0, startedAt: new Date().toISOString() })
        useSystemStore.getState().setAssistant('observing', 'Blank note ready. Type anything; autosave handles the rest.')
        setExpanded(false)
      }
      return
    }
    setDelegatedGuide(guideId)
    const result = handleAssistantCommand('open Late Shift workspace')
    if (!result.ok && result.error.code !== 'PERMISSION_REQUIRED') setDelegatedGuide(undefined)
    setExpanded(false)
  }

  const dismissGuideOffer = (guideId: GuideId) => {
    discover(guideDiscovery(guideId, 'dismissed'))
    const next = NEXT_GUIDE[guideId]
    setGuideOffer(next)
    if (next) {
      useSystemStore.getState().setAssistant('idle', 'Skipped. I can help with the next bit, or stay quiet.')
    } else {
      if (useSystemStore.getState().firstRun.stage === 'offered') setFirstRunStage('complete')
      useSystemStore.getState().setAssistant('idle', 'No problem. I will wait until asked.')
    }
    scheduleSave()
  }

  useEffect(() => {
    const updateViewport = () => setViewport({ width: globalThis.innerWidth, height: globalThis.innerHeight })
    globalThis.addEventListener('resize', updateViewport)
    return () => globalThis.removeEventListener('resize', updateViewport)
  }, [])

  useEffect(() => {
    const complete = (event: Event) => {
      const targetId = (event as CustomEvent<{ targetId?: GuideTargetId }>).detail?.targetId
      if (targetId) setCompletedTargets((current) => current.includes(targetId) ? current : [...current, targetId])
    }
    document.addEventListener(GUIDE_TARGET_COMPLETE_EVENT, complete)
    return () => document.removeEventListener(GUIDE_TARGET_COMPLETE_EVENT, complete)
  }, [])

  useEffect(() => {
    if (!bootedBefore || firstRun.stage !== 'new' || !visible) return
    const timer = globalThis.setTimeout(() => {
      setFirstRunStage('offered')
      useSystemStore.getState().setAssistant(
        'observing',
        'New desk? I can point at real controls, do the fiddly parts with permission, or leave you to explore.',
      )
      setView('context')
      setExpanded(true)
    }, reducedMotion ? 80 : 620)
    return () => globalThis.clearTimeout(timer)
  }, [bootedBefore, firstRun.stage, reducedMotion, visible])

  useEffect(() => {
    if (previousActiveWindow.current !== activeWindowId) {
      if (!guideSession && !guideOffer) setExpanded(false)
      setNudgeVisible(false)
      setView('context')
      previousActiveWindow.current = activeWindowId
    }
  }, [activeWindowId, guideOffer, guideSession])

  useEffect(() => {
    void getAgentStatus().then((status) => {
      if (status.configured) setSource('nvidia')
    })
  }, [])

  useEffect(() => {
    if (!guideStep || !guideSession) return
    const happened = (type: 'file.moved' | 'file.created' | 'file.changed' | 'workspace.launched') =>
      events.some((event) => event.type === type && event.at >= guideSession.startedAt)
    const goalComplete =
      (guideSession.guideId === 'downloads-cleanup' && happened('file.moved'))
      || (guideSession.guideId === 'notes-basics' && happened('file.changed'))
      || (guideSession.guideId === 'workspace-setup' && happened('workspace.launched'))
    if (goalComplete) {
      const timer = globalThis.setTimeout(
        () => finishGuide(guideSession.guideId, guideSession.source),
        reducedMotion ? 0 : 320,
      )
      return () => globalThis.clearTimeout(timer)
    }
    const completed = (targetId: GuideTargetId) => {
      switch (targetId) {
        case 'desktop.downloads':
          return currentFolderId === IDS.downloads && windows.some((window) => window.appId === 'explorer' && !window.minimized)
        case 'explorer.ask-brixy': return proposal?.kind === 'cleanup'
        case 'cleanup.exclude': return completedTargets.includes('cleanup.exclude')
        case 'cleanup.apply': return happened('file.moved')
        case 'dock.notes': return activeWindow?.appId === 'notes'
        case 'notes.new': return happened('file.created')
        case 'notes.editor': return happened('file.changed')
        case 'dock.workspaces': return activeWindow?.appId === 'workspaces'
        case 'workspaces.launch': return happened('workspace.launched')
      }
    }
    const nextIndex = guideSession.steps.findIndex((step) => !completed(step.targetId))
    if (nextIndex < 0 || nextIndex === guideSession.stepIndex) return
    const timer = globalThis.setTimeout(() => {
      const current = useSystemStore.getState().guideSession
      if (!current || current.guideId !== guideSession.guideId) return
      const next = { ...current, stepIndex: nextIndex }
      setGuideSession(next)
      useSystemStore.getState().setAssistant('observing', next.steps[nextIndex].instruction)
    }, reducedMotion ? 0 : 180)
    return () => globalThis.clearTimeout(timer)
  }, [activeWindow?.appId, completedTargets, currentFolderId, events, finishGuide, guideSession, guideStep, proposal?.kind, reducedMotion, setGuideSession, windows])

  useEffect(() => {
    if (!delegatedGuide) return
    const latest = events.at(-1)
    if (delegatedGuide === 'workspace-setup' && latest?.type === 'workspace.launched') {
      finishGuide(delegatedGuide, source)
    }
  }, [delegatedGuide, events, finishGuide, source])

  useEffect(() => {
    if (!guideStep || guideSession?.source !== 'nvidia') return
    const timer = globalThis.setTimeout(() => {
      if (document.querySelector(`[data-brixy-target="${guideStep.targetId}"]`)) return
      const fallback = localGuidePlan(guideSession.guideId)
      setSource('local')
      setGuideSession({ ...fallback, stepIndex: 0, startedAt: guideSession.startedAt })
      useSystemStore.getState().setAssistant('observing', fallback.steps[0].instruction)
    }, 1_400)
    return () => globalThis.clearTimeout(timer)
  }, [guideSession, guideStep, setGuideSession])

  useEffect(() => {
    const latest = events.at(-1)
    if (source !== 'nvidia' || !latest || initiative !== 'standard' || !visible || guideSession || guideOffer || lastObservedEvent.current === latest.id) return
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
  }, [events, guideOffer, guideSession, initiative, source, visible])

  useEffect(() => {
    if (firstRun.stage !== 'complete' || initiative !== 'standard' || !visible || guideSession || guideOffer) return
    const appId = activeWindow?.appId
    const hint = appId ? FIRST_USE_HINTS[appId] : undefined
    const key = appId ? `hint.${appId}.shown` : undefined
    if (!hint || !key || discoveries.includes(key)) return
    const timer = globalThis.setTimeout(() => {
      discover(key)
      useSystemStore.getState().setAssistant('observing', hint)
      scheduleSave()
    }, 1_800)
    return () => globalThis.clearTimeout(timer)
  }, [activeWindow?.appId, discoveries, discover, firstRun.stage, guideOffer, guideSession, initiative, visible])

  useEffect(() => {
    if (expanded || state === 'idle' || guideSession) {
      setNudgeVisible(false)
      return
    }
    setNudgeVisible(true)
    const timer = globalThis.setTimeout(() => setNudgeVisible(false), guideSession ? 10_000 : state === 'failure' ? 9_000 : 6_500)
    return () => globalThis.clearTimeout(timer)
  }, [expanded, guideSession, message, state])

  const anchor = useMemo(() => {
    const width = viewport.width || 1280
    const height = viewport.height || 800
    if (firstRun.stage === 'offered' && !guideOffer && !guideSession) {
      return { kind: 'encounter' as const, side: 'left' as const, x: width - 126, y: clamp(Math.round(height * 0.38), 120, height - 190) }
    }
    if (activeWindow) {
      const residentWidth = 80
      const rightX = activeWindow.x + activeWindow.width + 8
      const fitsRight = rightX + residentWidth <= width - 8
      return {
        kind: guideSession ? 'guide' as const : 'window' as const,
        side: fitsRight ? 'left' as const : 'right' as const,
        x: fitsRight ? rightX : clamp(activeWindow.x - residentWidth - 8, 8, width - residentWidth - 8),
        y: clamp(activeWindow.y + 42, 36, height - 172),
      }
    }
    const desktopIndex = selectedNode ? DESKTOP_ANCHORS.findIndex((id) => id === selectedNode.id) : -1
    if (desktopIndex >= 0) return { kind: guideSession ? 'guide' as const : 'object' as const, side: 'right' as const, x: 104, y: 28 + desktopIndex * 96 }
    return { kind: 'desktop' as const, side: 'left' as const, x: width - 108, y: height - 190 }
  }, [activeWindow, firstRun.stage, guideOffer, guideSession, selectedNode, viewport])

  const context = useMemo(() => {
    if (firstRun.stage === 'offered' && !guideOffer && !guideSession) {
      return {
        label: 'First hello',
        title: 'Help when you want it.',
        actions: [
          { label: 'Guide me', command: 'first-run:guide', icon: Sparkle },
          { label: 'Let me explore', command: 'first-run:skip', icon: ArrowRight },
        ],
      }
    }
    if (guideOffer) {
      const guide = GUIDE_LABELS[guideOffer]
      return {
        label: guide.label,
        title: guide.title,
        actions: [
          { label: 'Show me', command: `guide:show:${guideOffer}`, icon: Sparkle },
          { label: 'Do it for me', command: `guide:do:${guideOffer}`, icon: Broom },
          { label: 'Not now', command: `guide:dismiss:${guideOffer}`, icon: ArrowRight },
        ],
      }
    }
    if (guideSession && guideStep) {
      const guide = GUIDE_LABELS[guideSession.guideId]
      return {
        label: `${guide.label} guide`,
        title: `Step ${guideSession.stepIndex + 1} of ${guideSession.steps.length}`,
        actions: [{ label: 'Stop guide', command: 'guide:stop', icon: X }],
      }
    }

    const label = activeWindow ? APP_META[activeWindow.appId].label : selectedNode ? 'Desktop item' : 'Desktop'
    const title = selectedNode?.name ?? activeWindow?.title ?? 'Your desktop'
    const actions: Array<{ label: string; command: string; icon: typeof Broom }> = []
    if (currentFolderId === IDS.downloads || selectedNode?.id === IDS.downloads) {
      actions.push({ label: 'Teach me a safe cleanup', command: 'guide:offer:downloads-cleanup', icon: Sparkle })
    }
    if (activeWindow?.appId === 'notes') actions.push({ label: 'Teach me Notes', command: 'guide:offer:notes-basics', icon: Sparkle })
    if (activeWindow?.appId === 'workspaces') actions.push({ label: 'Teach me Workspaces', command: 'guide:offer:workspace-setup', icon: Sparkle })
    if (selectedNode && selectedNode.id !== IDS.downloads) actions.push({ label: 'Explain this', command: 'explain selected file', icon: Sparkle })
    if (actions.length < 2 && !activeWindow) actions.push({ label: 'Arrange Late Shift', command: 'open Late Shift', icon: Sparkle })
    if (actions.length < 2) actions.push({ label: 'What changed?', command: 'what changed?', icon: ClockCounterClockwise })
    if (actions.length < 3) actions.push({ label: 'Undo last move', command: 'undo', icon: ClockCounterClockwise })
    return { label, title, actions: actions.slice(0, 3) }
  }, [activeWindow, currentFolderId, firstRun.stage, guideOffer, guideSession, guideStep, selectedNode])

  const runContextAction = (command: string) => {
    if (command === 'first-run:guide') {
      setGuideOffer('downloads-cleanup')
      useFilesStore.getState().select([IDS.downloads])
      useSystemStore.getState().setAssistant('observing', 'First lesson: I can show you how to clean Downloads, handle the setup, or skip it.')
      return
    }
    if (command === 'first-run:skip') {
      setFirstRunStage('skipped')
      useSystemStore.getState().setAssistant('idle', 'Perfect. I will stay out of the way until asked.')
      setExpanded(false)
      return
    }
    if (command === 'guide:stop') {
      stopGuide()
      return
    }
    const guideMatch = command.match(/^guide:(show|do|dismiss|offer):(.+)$/)
    if (guideMatch) {
      const action = guideMatch[1]
      const guideId = guideMatch[2] as GuideId
      if (action === 'show') void startGuide(guideId)
      if (action === 'do') doGuide(guideId)
      if (action === 'dismiss') dismissGuideOffer(guideId)
      if (action === 'offer') {
        setGuideOffer(guideId)
        useSystemStore.getState().setAssistant('observing', 'Your call: I can point, handle the setup, or leave it alone.')
      }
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
    setGuideSession(undefined)
    setGuideOffer(undefined)
    setDelegatedGuide(undefined)
    dismiss()
    recordEvent({ type: 'brixy.dismissed' })
    scheduleSave()
  }

  const closePanel = () => setExpanded(false)
  const openResident = () => {
    setView('context')
    setExpanded(true)
  }

  return (
    <>
      <GuideSpotlight step={guideStep} reducedMotion={reducedMotion} onEscape={stopGuide} />
      <AnimatePresence>
        {visible && (
          <motion.div
            className="brixy-resident"
            data-anchor={anchor.kind}
            data-side={anchor.side}
            initial={reducedMotion ? false : { opacity: 0, x: anchor.x, y: anchor.y + 14 }}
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
                  initial={reducedMotion ? false : { opacity: 0, scale: 0.94, x: anchor.side === 'left' ? 8 : -8 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.96, pointerEvents: 'none' }}
                  transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 430, damping: 34, bounce: 0 }}
                  onClick={openResident}
                >
                  <span>{guideSession ? 'guiding' : state}</span>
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
                  initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97, pointerEvents: 'none' }}
                  transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 430, damping: 34, bounce: 0 }}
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
                          <span><i className={`brixy-state-dot state-${state}`} />{busy ? 'planning' : guideSession ? `guide · ${guideSession.source}` : state}</span>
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
                            placeholder="Describe a move or ask for help…"
                            disabled={busy}
                          />
                          <button type="submit" aria-label="Send command" disabled={busy || !input.trim()}>{busy ? <CircleNotch className="spin" /> : <ArrowRight />}</button>
                        </form>
                        {state === 'success' && <button className="undo-inline" type="button" onClick={undoLast}>Undo that move</button>}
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
                        <div className="brixy-model-line"><span className={`brixy-state-dot state-${state}`} /><strong>{source === 'nvidia' ? 'Nemotron Super' : 'Local rules'}</strong><small>{source === 'nvidia' ? 'Hosted guidance' : 'Deterministic fallback'}</small></div>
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
              data-state={guideSession ? 'guiding' : state}
              onClick={() => expanded ? closePanel() : openResident()}
              whileHover={reducedMotion ? undefined : { y: -4, rotate: -1 }}
              whileTap={reducedMotion ? undefined : { scale: 0.96 }}
              transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 32, bounce: 0 }}
            >
              <span className="brixy-squircle-shell" aria-hidden="true" />
              <span className="brixy-fluid-shell" aria-hidden="true"><i /><i /></span>
              <BrixyMark state={guideSession ? 'guiding' : state} decorative reducedMotion={reducedMotion} size={52} />
              <span className="brixy-trigger-status" aria-hidden="true">{state === 'thinking' ? '…' : guideSession ? '↗' : ''}</span>
              <span className="brixy-trigger-label">BRIXY</span>
            </motion.button>
            <button type="button" className="brixy-dismiss-button" aria-label="Dismiss BRIXY" title="Dismiss BRIXY" onClick={dismissAssistant}><X /></button>
          </motion.div>
        )}
      </AnimatePresence>
      {proposal?.kind === 'cleanup' && <CleanupDialog proposal={proposal} />}
      {proposal?.kind === 'memory' && <MemoryDialog proposal={proposal} />}
      {proposal?.kind === 'permission' && <PermissionDialog proposal={proposal} />}
    </>
  )
}
