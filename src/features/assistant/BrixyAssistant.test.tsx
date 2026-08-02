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

  it('offers a real, optional first encounter after first boot', async () => {
    useSystemStore.getState().markBooted()
    useSystemStore.getState().patchPreferences({ reducedMotion: true })
    render(<BrixyAssistant />)
    fireEvent.click(await screen.findByRole('button', { name: 'Show me the useful bit' }))
    expect(useSystemStore.getState().firstRun.stage).toBe('downloads')
    expect(useFilesStore.getState().selectedIds).toEqual([IDS.downloads])
    expect(useSystemStore.getState().assistantVisible).toBe(true)
  })
})
