import type {
  FileNode,
  FolderNode,
  Preferences,
  VfsNode,
  Workspace,
  WorldSnapshotV1,
} from './types'

export const IDS = {
  root: 'root',
  desktop: 'folder-desktop',
  downloads: 'folder-downloads',
  documents: 'folder-documents',
  recoveredDocuments: 'folder-documents-recovered',
  notes: 'folder-notes',
  music: 'folder-music',
  recoveredMusic: 'folder-music-recovered',
  pictures: 'folder-pictures',
  recoveredPictures: 'folder-pictures-recovered',
  workspaces: 'folder-workspaces',
  system: 'folder-system',
  brixySystem: 'folder-brixy-system',
  logs: 'folder-logs',
  lostFound: 'folder-lost-found',
  trash: 'folder-trash',
} as const

const old = '2009-11-03T18:42:00.000Z'
const recent = '2026-07-31T04:10:00.000Z'

function folder(
  id: string,
  parentId: string | null,
  name: string,
  hidden = false,
): FolderNode {
  return { id, parentId, name, kind: 'folder', createdAt: old, modifiedAt: recent, hidden }
}

function file(
  id: string,
  parentId: string,
  name: string,
  content: string,
  mimeType = 'text/plain',
  assetUrl?: string,
  hidden = false,
): FileNode {
  return {
    id,
    parentId,
    name,
    kind: 'file',
    content,
    mimeType,
    size: content.length,
    assetUrl,
    createdAt: old,
    modifiedAt: recent,
    hidden,
  }
}

export function createSeedNodes(): Record<string, VfsNode> {
  const nodes: VfsNode[] = [
    folder(IDS.root, null, 'FOGDECK'),
    folder(IDS.desktop, IDS.root, 'Desktop'),
    folder(IDS.downloads, IDS.root, 'Downloads'),
    folder(IDS.documents, IDS.root, 'Documents'),
    folder(IDS.recoveredDocuments, IDS.documents, 'Recovered'),
    folder(IDS.notes, IDS.documents, 'Notes'),
    folder(IDS.music, IDS.root, 'Music'),
    folder(IDS.recoveredMusic, IDS.music, 'Recovered'),
    folder(IDS.pictures, IDS.root, 'Pictures'),
    folder(IDS.recoveredPictures, IDS.pictures, 'Recovered'),
    folder(IDS.workspaces, IDS.root, 'Workspaces'),
    folder(IDS.system, IDS.root, '.system', true),
    folder(IDS.brixySystem, IDS.system, 'brixy', true),
    folder(IDS.logs, IDS.brixySystem, 'logs', true),
    folder(IDS.lostFound, IDS.root, '.lost+found', true),
    folder(IDS.trash, IDS.root, 'Trash'),

    file('desktop-readme', IDS.desktop, 'READ ME FIRST.txt',
      'Welcome to Fogdeck. Nothing here is precious, and almost everything can be undone.\n\nBRIXY has opinions, not authority.'),
    file('desktop-shortcut', IDS.desktop, 'Late Shift.workspace',
      'workspace://late-shift', 'application/x-brixy-workspace'),
    file('desktop-draft', IDS.desktop, 'untitled-4.txt',
      'Tiny agenda:\n- name the orange folder\n- teach BRIXY the difference between urgent and interesting\n- buy tea'),

    file('download-shot-1', IDS.downloads, 'screen_0043.png', '', 'image/png',
      '/assets/world/desk-after-rain.png'),
    file('download-shot-2', IDS.downloads, 'screen_0043 copy.png', '', 'image/png',
      '/assets/world/desk-after-rain.png'),
    file('download-shot-3', IDS.downloads, 'desktop-before.png', '', 'image/png',
      '/assets/world/desk-after-rain.png'),
    file('download-note-1', IDS.downloads, 'notes-final-final.txt',
      'This is final in the emotional sense.\nThe useful version is probably in Documents.'),
    file('download-note-2', IDS.downloads, 'shopping maybe.txt',
      'tea\nblank CDs\nprinter cable\nsomething orange'),
    file('download-doc-1', IDS.downloads, 'receipt-07.pdf',
      'Corner-shop receipt. Tea, batteries, and an optimistic amount of cable.', 'application/pdf'),
    file('download-doc-2', IDS.downloads, 'system-map.pdf',
      'A hand-drawn map of Fogdeck. The shortcuts are more accurate than the roads.', 'application/pdf'),
    file('download-zip', IDS.downloads, 'photos_to_sort.zip',
      'Unsorted photo archive from the old camera import.', 'application/zip'),
    file('download-audio-1', IDS.downloads, 'blue_room_mix.wav',
      'audio', 'audio/wav', '/assets/audio/blue-room.wav'),
    file('download-audio-2', IDS.downloads, 'noon_static.wav',
      'audio', 'audio/wav', '/assets/audio/noon-static.wav'),
    file('download-link', IDS.downloads, 'old-homepage.url',
      'brixy://home', 'text/uri-list'),
    file('download-log', IDS.downloads, 'transfer_terminated.log',
      '21:04 transfer started\n21:04 destination went for tea\n21:05 source left exactly where it was'),
    file('download-data', IDS.downloads, 'playlist_backup.json',
      '{"name":"rain queue","tracks":["blue room","noon static","afterimage"]}', 'application/json'),
    file('download-mystery', IDS.downloads, 'DO_NOT_SORT.dat',
      'This file contains one excellent filename and no useful data.', 'application/octet-stream'),

    file('note-field', IDS.notes, 'field notes.txt',
      'Three windows is the sweet spot. Four is ambition. Five means the music is doing the work.'),
    file('note-unsent', IDS.notes, 'unsent.txt',
      'BRIXY is best at the annoying middle step: the part between deciding and actually moving the files.'),
    file('note-april', IDS.notes, 'april list.txt',
      '1. Label the archive\n2. Fix the music player\n3. Stop moving Downloads back'),

    file('music-blue', IDS.music, 'Blue Room.wav', 'audio', 'audio/wav',
      '/assets/audio/blue-room.wav'),
    file('music-noon', IDS.music, 'Noon Static.wav', 'audio', 'audio/wav',
      '/assets/audio/noon-static.wav'),
    file('music-after', IDS.music, 'Afterimage.wav', 'audio', 'audio/wav',
      '/assets/audio/afterimage.wav'),
    file('music-playlist', IDS.music, 'Rain Queue.playlist',
      'Blue Room.wav\nNoon Static.wav\nAfterimage.wav', 'application/x-brixy-playlist'),

    file('picture-desk', IDS.pictures, 'desk-after-rain.png', '', 'image/png',
      '/assets/world/desk-after-rain.png'),
    file('picture-caption', IDS.pictures, 'about the desk.txt',
      'Taken after rain, mostly because the mug finally matched the wallpaper.'),

    file('workspace-late', IDS.workspaces, 'Late Shift.workspace',
      'Notes + Music + Archive', 'application/x-brixy-workspace'),

    file('log-awake', IDS.logs, 'first-awake.log',
      '2009-11-03 18:42 resident ready\n2009-11-03 18:43 user returned with tea\n2026-07-31 04:10 display active', 'text/plain', undefined, true),
    file('log-habits', IDS.logs, 'habits.pending',
      'No habits stored without approval.', 'text/plain', undefined, true),
    file('lost-index', IDS.lostFound, 'index.fragment',
      'archive://weather / archive://messages / brixy://after', 'text/plain', undefined, true),
    file('lost-locked', IDS.lostFound, 'ORCHARD.lock',
      'Checksum mismatch. Probably a recipe. Still sealed.', 'application/octet-stream', undefined, true),
  ]

  return Object.fromEntries(nodes.map((node) => [node.id, node]))
}

export const defaultPreferences: Preferences = {
  theme: 'light',
  wallpaper: 'hill-cat',
  reducedMotion: false,
  sound: false,
  initiative: 'standard',
  tone: 'dry',
  humor: 56,
  warmth: 72,
  candor: 78,
  voiceReplies: false,
  rememberConversation: false,
  showHidden: false,
  permissions: {
    fileOrganization: 'ask',
    settings: 'ask',
    workspaces: 'ask',
    terminal: 'ask',
  },
}

export const seedWorkspaces: Workspace[] = [
  {
    id: 'workspace-late-shift',
    name: 'Late Shift',
    createdAt: old,
    windows: [
      { appId: 'notes', title: 'Notes', x: 42, y: 48, width: 680, height: 610, maximized: false, context: { nodeId: 'note-field' } },
      { appId: 'music', title: 'Music', x: 690, y: 62, width: 680, height: 500, maximized: false },
      { appId: 'browser', title: 'Archive', x: 180, y: 220, width: 820, height: 570, maximized: false, context: { url: 'brixy://archive' } },
      { appId: 'explorer', title: 'Pictures', x: 500, y: 150, width: 880, height: 620, maximized: false, context: { nodeId: IDS.pictures } },
    ],
  },
  {
    id: 'workspace-clear-desk',
    name: 'Clear Desk',
    createdAt: old,
    windows: [
      { appId: 'explorer', title: 'Downloads', x: 34, y: 46, width: 780, height: 610, maximized: false, context: { nodeId: IDS.downloads } },
      { appId: 'notes', title: 'Notes', x: 760, y: 82, width: 650, height: 560, maximized: false, context: { nodeId: 'note-field' } },
    ],
  },
]

export function createSeedSnapshot(): WorldSnapshotV1 {
  return {
    version: 1,
    files: createSeedNodes(),
    windows: [],
    workspaces: structuredClone(seedWorkspaces),
    preferences: structuredClone(defaultPreferences),
    notifications: [],
    memories: [],
    conversation: [],
    events: [],
    discoveries: [],
    bootedBefore: false,
    firstRun: { stage: 'new' },
    assistantVisible: true,
  }
}
