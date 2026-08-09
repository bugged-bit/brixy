import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('guided cleanup, notes, workspace, dismissal and desktop accessibility', async ({ page }) => {
  test.setTimeout(120_000)
  const browserErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text())
  })
  page.on('pageerror', (error) => browserErrors.push(error.message))

  await page.goto('/')
  await page.getByRole('button', { name: 'Power on' }).click()
  await expect(page.getByRole('button', { name: 'Application index' })).toBeVisible()
  await expect(page.locator('.window-frame')).toHaveCount(0)

  const enteredFullscreen = await page.evaluate(() => Boolean(document.fullscreenElement))
  if (enteredFullscreen) {
    await page.evaluate(() => document.exitFullscreen())
    await expect(page.getByRole('button', { name: 'Enter fullscreen' })).toBeVisible()
  }

  await page.getByRole('button', { name: 'Guide me' }).press('Enter')
  await page.getByRole('button', { name: 'Show me', exact: true }).click()
  await page.getByRole('button', { name: 'Downloads', exact: true }).dblclick()
  await page.getByRole('button', { name: 'Ask BRIXY to tidy' }).click()
  await page.locator('[data-brixy-target="cleanup.exclude"]').uncheck()
  await page.getByRole('button', { name: 'Move 11 items' }).click()
  await expect(page.getByRole('region', { name: 'Downloads contents' }).getByRole('button')).toHaveCount(3)
  await page.getByRole('button', { name: 'Undo that move' }).click()
  await expect(page.getByRole('region', { name: 'Downloads contents' }).getByRole('button')).toHaveCount(14)

  await page.getByRole('button', { name: 'Show me', exact: true }).click()
  await page.getByRole('button', { name: 'Notes', exact: true }).click()
  await page.getByRole('button', { name: 'New note' }).click()
  await page.locator('[data-brixy-target="notes.editor"]').fill('BRIXY showed me where to write. Autosave handled the rest.')
  await expect(page.getByText('SAVED LOCALLY')).toBeVisible()

  await page.getByRole('button', { name: 'Do it for me' }).click()
  await page.getByRole('button', { name: 'Allow once' }).click()
  await expect(page.getByRole('region', { name: 'Notes window' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Music window' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Internal Browser window' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Explorer window' })).toBeVisible()
  await page.getByRole('button', { name: 'Dismiss BRIXY' }).click()
  await expect(page.getByRole('button', { name: 'Open BRIXY' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Settings window' })).toBeVisible()
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  await page.waitForTimeout(300)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Power on' }).click()
  await expect(page.getByRole('button', { name: 'Application index' })).toBeVisible()
  await expect(page.locator('.window-frame')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Guide me' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Open BRIXY' })).toHaveCount(0)

  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
  expect(browserErrors).toEqual([])
})

test('BRIXY stays on-screen beside a laptop-sized window', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Power on' }).click()
  await expect(page.getByRole('button', { name: 'Application index' })).toBeVisible()
  await page.getByRole('button', { name: 'Let me explore' }).press('Enter')
  await page.getByRole('button', { name: 'Downloads', exact: true }).dblclick()
  await page.getByRole('button', { name: 'Open BRIXY', exact: true }).click()

  for (const locator of [
    page.getByRole('region', { name: 'Explorer window' }),
    page.getByLabel('BRIXY assistant'),
    page.getByRole('button', { name: 'Collapse BRIXY' }),
  ]) {
    const box = await locator.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(1366)
    expect(box!.y + box!.height).toBeLessThanOrEqual(768)
  }
})
