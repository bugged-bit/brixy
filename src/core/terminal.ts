import { childrenOf, getPath, resolvePath } from './filesystem'
import { handleAssistantCommand } from './assistant'
import {
  dispatchWorldAction,
  openApp,
  recordEvent,
  resetWorld,
} from './runtime'
import { IDS } from './seed'
import { useFilesStore } from './stores/files'
import { useSystemStore } from './stores/system'
import type { NodeId } from './types'

export interface TerminalResult {
  cwd: NodeId
  lines: string[]
  clear?: boolean
}

export function tokenize(command: string): string[] {
  const tokens: string[] = []
  let current = ''
  let quote: '"' | "'" | undefined
  let escaped = false
  for (const char of command.trim()) {
    if (escaped) {
      current += char
      escaped = false
    } else if (char === '\\' && quote) {
      escaped = true
    } else if (quote) {
      if (char === quote) quote = undefined
      else current += char
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (/\s/.test(char)) {
      if (current) tokens.push(current)
      current = ''
    } else current += char
  }
  if (current) tokens.push(current)
  return tokens
}

function output(cwd: NodeId, ...lines: string[]): TerminalResult {
  return { cwd, lines }
}

export function runTerminal(command: string, cwd: NodeId = IDS.root): TerminalResult {
  const [name = '', ...args] = tokenize(command)
  const files = useFilesStore.getState()
  const nodes = files.nodes
  const system = useSystemStore.getState()
  if (command.trim()) recordEvent({ type: 'terminal.command', command: command.trim() })

  switch (name.toLowerCase()) {
    case '':
      return output(cwd)
    case 'help':
      return output(cwd,
        'help  ls [-a]  cd <path>  pwd  cat <file>  open <path|app>',
        'mv <source> <folder>  mkdir <name>  touch <name>  clear  history',
        'whoami  brixy <request>  workspace [list|open <name>]  reset --confirm')
    case 'pwd':
      return output(cwd, getPath(nodes, cwd) || '/')
    case 'ls': {
      const all = args.includes('-a')
      if (all) system.discover('terminal-hidden-files')
      const items = childrenOf(nodes, cwd, all, cwd === IDS.trash)
      return output(cwd, items.map((item) => `${item.kind === 'folder' ? 'd' : '-'}  ${item.name}`).join('\n') || '(empty)')
    }
    case 'cd': {
      const target = resolvePath(nodes, args[0] ?? '/', cwd)
      if (!target || target.kind !== 'folder') return output(cwd, `cd: ${args[0] ?? ''}: folder not found`)
      if (target.hidden) system.discover('terminal-hidden-files')
      return output(target.id)
    }
    case 'cat': {
      const target = resolvePath(nodes, args.join(' '), cwd)
      if (!target || target.kind !== 'file') return output(cwd, `cat: ${args.join(' ')}: file not found`)
      return output(cwd, target.content || `[${target.mimeType} file]`)
    }
    case 'open': {
      const targetName = args.join(' ')
      const target = resolvePath(nodes, targetName, cwd)
      if (target) {
        if (target.kind === 'folder') {
          files.viewFolder(target.id)
          openApp('explorer', { nodeId: target.id })
        } else {
          files.select([target.id])
          files.touchRecent(target.id)
          openApp(target.mimeType.startsWith('audio/') ? 'music' : 'notes', { nodeId: target.id })
        }
        return output(cwd, `opened ${target.name}`)
      }
      const app = (['explorer', 'notes', 'music', 'terminal', 'settings', 'browser', 'workspaces'] as const)
        .find((candidate) => candidate === targetName.toLowerCase())
      if (!app) return output(cwd, `open: ${targetName}: not found`)
      openApp(app)
      return output(cwd, `opened ${app}`)
    }
    case 'mkdir': {
      const created = dispatchWorldAction({ type: 'folder.create', parentId: cwd, name: args.join(' ') })
      return output(cwd, created.ok ? '' : `mkdir: ${created.error.message}`)
    }
    case 'touch': {
      const created = dispatchWorldAction({ type: 'file.create', parentId: cwd, name: args.join(' ') })
      return output(cwd, created.ok ? '' : `touch: ${created.error.message}`)
    }
    case 'mv': {
      const source = resolvePath(nodes, args[0] ?? '', cwd)
      const target = resolvePath(nodes, args[1] ?? '', cwd)
      if (!source || !target || target.kind !== 'folder') return output(cwd, 'mv: source or destination not found')
      const moved = dispatchWorldAction({ type: 'node.move', nodeId: source.id, targetFolderId: target.id })
      return output(cwd, moved.ok ? '' : `mv: ${moved.error.message}`)
    }
    case 'history':
      return output(cwd, system.events
        .filter((item) => item.type === 'terminal.command')
        .slice(-20)
        .map((item, index) => `${index + 1}  ${item.command}`)
        .join('\n'))
    case 'whoami':
      return output(cwd, 'guest@fogdeck')
    case 'brixy':
      if (!args.length) return output(cwd, 'brixy: add a practical request')
      {
        const handled = handleAssistantCommand(args.join(' '))
        return output(cwd, handled.ok ? handled.value.message : `brixy: ${handled.error.message}`)
      }
    case 'workspace': {
      if (!args.length || args[0] === 'list') return output(cwd, system.workspaces.map((item) => item.name).join('\n'))
      if (args[0] !== 'open') return output(cwd, 'workspace: use list or open <name>')
      const wanted = args.slice(1).join(' ').toLowerCase()
      const workspace = system.workspaces.find((item) => item.name.toLowerCase() === wanted)
      if (!workspace) return output(cwd, `workspace: ${wanted}: not found`)
      dispatchWorldAction({ type: 'workspace.launch', workspaceId: workspace.id })
      return output(cwd, `launched ${workspace.name}`)
    }
    case 'clear':
      return { cwd, lines: [], clear: true }
    case 'reset':
      if (args[0] !== '--confirm') return output(cwd, 'reset: this restores the seeded world. Run reset --confirm')
      resetWorld()
      return output(IDS.root, 'world reset')
    default:
      return output(cwd, `${name}: unsupported command. Run help.`)
  }
}
