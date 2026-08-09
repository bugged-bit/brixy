import type { GuideId, GuidePlan, GuideTargetId } from './types'

export const GUIDE_TARGET_IDS = [
  'desktop.downloads',
  'explorer.ask-brixy',
  'cleanup.exclude',
  'cleanup.apply',
  'dock.notes',
  'notes.new',
  'notes.editor',
  'dock.workspaces',
  'workspaces.launch',
] as const satisfies readonly GuideTargetId[]

export const GUIDE_TARGETS: Record<GuideTargetId, string> = {
  'desktop.downloads': 'Open the Downloads folder from the desktop.',
  'explorer.ask-brixy': 'Ask BRIXY to review the clutter in Downloads.',
  'cleanup.exclude': 'Exclude one file from the proposed cleanup.',
  'cleanup.apply': 'Approve the remaining safe file moves.',
  'dock.notes': 'Open Notes from the application dock.',
  'notes.new': 'Create a new local note.',
  'notes.editor': 'Type into the note editor and let autosave finish.',
  'dock.workspaces': 'Open Workspaces from the application dock.',
  'workspaces.launch': 'Launch the saved Late Shift workspace.',
}

export const GUIDE_TARGETS_BY_ID: Record<GuideId, GuideTargetId[]> = {
  'downloads-cleanup': [
    'desktop.downloads',
    'explorer.ask-brixy',
    'cleanup.exclude',
    'cleanup.apply',
  ],
  'notes-basics': ['dock.notes', 'notes.new', 'notes.editor'],
  'workspace-setup': ['dock.workspaces', 'workspaces.launch'],
}

export const GUIDE_LABELS: Record<GuideId, { label: string; title: string; goal: string }> = {
  'downloads-cleanup': {
    label: 'Downloads',
    title: 'A calmer Downloads folder',
    goal: 'Teach the user to inspect and approve a safe Downloads cleanup.',
  },
  'notes-basics': {
    label: 'Notes',
    title: 'Write without worrying about Save',
    goal: 'Teach the user to create a note, type, and notice local autosave.',
  },
  'workspace-setup': {
    label: 'Workspaces',
    title: 'Bring back a useful desk',
    goal: 'Teach the user to restore a saved multi-window workspace.',
  },
}

export function localGuidePlan(guideId: GuideId): GuidePlan {
  return {
    kind: 'guide',
    guideId,
    source: 'local',
    steps: GUIDE_TARGETS_BY_ID[guideId].map((targetId) => ({
      targetId,
      instruction: GUIDE_TARGETS[targetId],
    })),
  }
}

export function guideDiscovery(guideId: GuideId, result: 'completed' | 'dismissed'): string {
  return `guide.${guideId}.${result}`
}

export function isGuideTargetId(value: string): value is GuideTargetId {
  return (GUIDE_TARGET_IDS as readonly string[]).includes(value)
}

export const GUIDE_TARGET_COMPLETE_EVENT = 'brixy:guide-target-complete'

export function completeGuideTarget(targetId: GuideTargetId): void {
  document.dispatchEvent(new CustomEvent(GUIDE_TARGET_COMPLETE_EVENT, { detail: { targetId } }))
}
