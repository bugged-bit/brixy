import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { openApp, resetWorld } from '../../core/runtime'
import { useSystemStore } from '../../core/stores/system'
import { IDS } from '../../core/seed'
import { useFilesStore } from '../../core/stores/files'
import { BrixyAssistant } from './BrixyAssistant'

describe('BRIXY assistant', () => {
  beforeEach(() => resetWorld())

  it('collapses its panel separately from dismissing the resident', async () => {
    render(<BrixyAssistant />)
    expect(screen.getByRole('button', { name: 'Open BRIXY' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText('BRIXY assistant')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open BRIXY' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close BRIXY panel' }))
    expect(useSystemStore.getState().assistantVisible).toBe(true)
    await waitFor(() => expect(screen.queryByLabelText('BRIXY assistant')).not.toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss BRIXY' }))
    expect(useSystemStore.getState().assistantVisible).toBe(false)
    await waitFor(() => expect(screen.queryByLabelText('BRIXY assistant')).not.toBeInTheDocument())
  })

  it('opens an editable cleanup review', async () => {
    render(<BrixyAssistant />)
    fireEvent.click(screen.getByRole('button', { name: 'Open BRIXY' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Ask BRIXY to act' }), { target: { value: 'cleanup' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send command' }))
    expect(await screen.findByRole('dialog', { name: 'Clean Downloads' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Move 12 items' })).toBeInTheDocument()
  })

  it('gets out of the way when focus moves to another app', async () => {
    render(<BrixyAssistant />)
    openApp('explorer')
    fireEvent.click(screen.getByRole('button', { name: 'Open BRIXY' }))
    expect(screen.getByLabelText('BRIXY assistant')).toBeInTheDocument()
    openApp('settings')
    await waitFor(() => expect(screen.queryByLabelText('BRIXY assistant')).not.toBeInTheDocument())
  })

  it('offers an optional guide and remembers a declined lesson', async () => {
    useSystemStore.getState().markBooted()
    useSystemStore.getState().patchPreferences({ reducedMotion: true })
    render(<BrixyAssistant />)
    fireEvent.click(await screen.findByRole('button', { name: 'Guide me' }))
    expect(useSystemStore.getState().firstRun.stage).toBe('offered')
    expect(useFilesStore.getState().selectedIds).toEqual([IDS.downloads])
    expect(screen.getByRole('button', { name: 'Show me' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Do it for me' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(useSystemStore.getState().discoveries).toContain('guide.downloads-cleanup.dismissed')
    expect(useSystemStore.getState().assistantVisible).toBe(true)
  })

  it('lets the user explore without future unsolicited guidance', async () => {
    useSystemStore.getState().markBooted()
    useSystemStore.getState().patchPreferences({ reducedMotion: true })
    render(<BrixyAssistant />)
    fireEvent.click(await screen.findByRole('button', { name: 'Let me explore' }))

    expect(useSystemStore.getState().firstRun).toEqual({ stage: 'skipped' })
    expect(useSystemStore.getState().assistantVisible).toBe(true)
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Guide me' })).not.toBeInTheDocument())
  })

  it('keeps delegated cleanup behind an editable approval', async () => {
    useSystemStore.getState().markBooted()
    useSystemStore.getState().patchPreferences({ reducedMotion: true })
    render(<BrixyAssistant />)
    fireEvent.click(await screen.findByRole('button', { name: 'Guide me' }))
    fireEvent.click(screen.getByRole('button', { name: 'Do it for me' }))

    expect(await screen.findByRole('dialog', { name: 'Clean Downloads' })).toBeInTheDocument()
    expect(useSystemStore.getState().guideSession?.steps).toEqual([
      expect.objectContaining({ targetId: 'cleanup.apply' }),
    ])
  })

  it('stops active guidance with Escape', async () => {
    useSystemStore.getState().markBooted()
    useSystemStore.getState().patchPreferences({ reducedMotion: true })
    render(<BrixyAssistant />)
    fireEvent.click(await screen.findByRole('button', { name: 'Guide me' }))
    fireEvent.click(screen.getByRole('button', { name: 'Show me' }))
    await waitFor(() => expect(useSystemStore.getState().guideSession?.guideId).toBe('downloads-cleanup'))
    fireEvent.keyDown(window, { key: 'Escape' })

    expect(useSystemStore.getState().guideSession).toBeUndefined()
    expect(useSystemStore.getState().discoveries).toContain('guide.downloads-cleanup.dismissed')
  })
})
