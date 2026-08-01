import { CaretRight, TerminalWindow } from '@phosphor-icons/react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { getPath } from '../core/filesystem'
import { IDS } from '../core/seed'
import { useFilesStore } from '../core/stores/files'
import { runTerminal } from '../core/terminal'
import type { NodeId } from '../core/types'

interface Line {
  id: number
  kind: 'command' | 'output'
  text: string
  path?: string
}

export function TerminalApp() {
  const nodes = useFilesStore((state) => state.nodes)
  const [cwd, setCwd] = useState<NodeId>(IDS.root)
  const [input, setInput] = useState('')
  const [lines, setLines] = useState<Line[]>([
    { id: 1, kind: 'output', text: 'FOGDECK shell 1.0 / local system session' },
    { id: 2, kind: 'output', text: 'Type help for available commands.' },
  ])
  const [history, setHistory] = useState<string[]>([])
  const [historyIndex, setHistoryIndex] = useState(0)
  const outputRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    outputRef.current?.scrollTo({ top: outputRef.current.scrollHeight })
  }, [lines])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const command = input.trim()
    const result = runTerminal(command, cwd)
    if (result.clear) setLines([])
    else {
      setLines((current) => [
        ...current,
        { id: Date.now(), kind: 'command' as const, text: command, path: getPath(nodes, cwd) || '/' },
        ...result.lines.filter(Boolean).map((text, index) => ({ id: Date.now() + index + 1, kind: 'output' as const, text })),
      ].slice(-120))
    }
    if (command) {
      setHistory((current) => [...current, command].slice(-50))
      setHistoryIndex(history.length + 1)
    }
    setCwd(result.cwd)
    setInput('')
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    const next = event.key === 'ArrowUp'
      ? Math.max(0, historyIndex - 1)
      : Math.min(history.length, historyIndex + 1)
    setHistoryIndex(next)
    setInput(history[next] ?? '')
  }

  return (
    <div className="app terminal-app">
      <header>
        <span><TerminalWindow weight="duotone" />FOGDECK TERMINAL</span>
        <span>SYSTEM: ONLINE</span>
        <span>USER: GUEST</span>
      </header>
      <div className="terminal-output" ref={outputRef} aria-live="polite">
        {lines.map((line) => line.kind === 'command' ? (
          <div className="terminal-command" key={line.id}>
            <span>guest@fogdeck:{line.path}</span><CaretRight /><strong>{line.text}</strong>
          </div>
        ) : <pre key={line.id}>{line.text}</pre>)}
      </div>
      <form onSubmit={submit}>
        <label htmlFor="terminal-input">guest@fogdeck:{getPath(nodes, cwd) || '/'}</label>
        <CaretRight />
        <input
          id="terminal-input"
          name="terminal-command"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={onKeyDown}
          autoFocus
        />
      </form>
    </div>
  )
}
