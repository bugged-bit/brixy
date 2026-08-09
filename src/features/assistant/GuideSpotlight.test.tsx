import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GuideSpotlight } from './GuideSpotlight'

describe('guide spotlight', () => {
  afterEach(() => document.querySelector('[data-brixy-target="desktop.downloads"]')?.remove())

  it('tracks a real target and lets Escape stop the guide', async () => {
    const target = document.createElement('button')
    target.dataset.brixyTarget = 'desktop.downloads'
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(30, 20, 100, 40))
    document.body.append(target)
    const onEscape = vi.fn()

    render(
      <GuideSpotlight
        step={{ targetId: 'desktop.downloads', instruction: 'Open Downloads.' }}
        reducedMotion
        onEscape={onEscape}
      />,
    )
    const spotlight = await screen.findByRole('status')
    expect(spotlight).toHaveStyle({ top: '14px', left: '24px', width: '112px', height: '52px' })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onEscape).toHaveBeenCalledOnce()
  })
})
