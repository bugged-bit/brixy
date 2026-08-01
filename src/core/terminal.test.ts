import { beforeEach, describe, expect, it } from 'vitest'
import { resetWorld } from './runtime'
import { IDS } from './seed'
import { useFilesStore } from './stores/files'
import { runTerminal, tokenize } from './terminal'

describe('terminal', () => {
  beforeEach(() => resetWorld())

  it('tokenizes quoted and escaped arguments', () => {
    expect(tokenize(`mv "field notes.txt" '../Other Folder'`)).toEqual(['mv', 'field notes.txt', '../Other Folder'])
    expect(tokenize(`touch "a \\"quoted\\" note.txt"`)).toEqual(['touch', 'a "quoted" note.txt'])
  })

  it('navigates the same filesystem', () => {
    const changed = runTerminal('cd Downloads', IDS.root)
    expect(changed.cwd).toBe(IDS.downloads)
    expect(runTerminal('pwd', changed.cwd).lines).toEqual(['/Downloads'])
    expect(runTerminal('ls', changed.cwd).lines.join('\n')).toContain('DO_NOT_SORT.dat')
  })

  it('creates and moves through world actions', () => {
    runTerminal('mkdir Inbox', IDS.root)
    const inbox = Object.values(useFilesStore.getState().nodes).find((node) => node.name === 'Inbox')
    expect(inbox?.kind).toBe('folder')
    runTerminal('touch draft.txt', IDS.downloads)
    runTerminal('mv draft.txt /Inbox', IDS.downloads)
    const draft = Object.values(useFilesStore.getState().nodes).find((node) => node.name === 'draft.txt')
    expect(draft?.parentId).toBe(inbox?.id)
  })

  it('requires explicit reset confirmation', () => {
    expect(runTerminal('reset').lines[0]).toContain('reset --confirm')
  })
})
