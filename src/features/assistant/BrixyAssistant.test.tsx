import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetWorld } from '../../core/runtime'
import { useSystemStore } from '../../core/stores/system'
import { BrixyAssistant } from './BrixyAssistant'

describe('BRIXY assistant', () => {
  beforeEach(() => resetWorld())

  it('starts collapsed and can be dismissed', async () => {
    render(<BrixyAssistant />)
    expect(screen.getByRole('button', { name: 'Open BRIXY' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText('BRIXY assistant')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open BRIXY' }))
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
})
