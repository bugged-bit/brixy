import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('cleanup, undo, workspace, persistence and desktop accessibility', async ({ page }) => {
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
  await page.getByRole('button', { name: 'Downloads', exact: true }).dblclick()
  await page.getByRole('button', { name: 'Review' }).click()
  await page.getByRole('checkbox', { name: 'FILE shopping maybe.txt Recovered' }).uncheck()
  await page.getByRole('button', { name: 'Move 11 items' }).click()
  await expect(page.getByRole('region', { name: 'Downloads contents' }).getByRole('button')).toHaveCount(3)
  await page.getByRole('button', { name: 'Open BRIXY' }).click()
  await page.getByRole('button', { name: 'Undo last action' }).click()
  await expect(page.getByRole('region', { name: 'Downloads contents' }).getByRole('button')).toHaveCount(14)

  await page.getByRole('textbox', { name: 'Ask BRIXY to act' }).fill('open Late Shift')
  await page.getByRole('button', { name: 'Send command' }).click()
  await expect(page.getByRole('region', { name: 'Notes window' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Music window' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Internal Browser window' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Explorer window' })).toBeVisible()

  await page.getByRole('button', { name: 'Terminal', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Terminal window' })).toBeVisible()
  await page.getByRole('textbox', { name: /guest@fogdeck/ }).fill('pwd')
  await page.getByRole('textbox', { name: /guest@fogdeck/ }).press('Enter')
  await expect(page.getByText('FOGDECK shell 1.0 / local system session')).toBeVisible()

  await page.getByRole('button', { name: 'Workspaces', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Workspaces window' })).toBeVisible()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Settings window' })).toBeVisible()
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  await page.waitForTimeout(300)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Power on' }).click()
  await expect(page.getByRole('button', { name: 'Application index' })).toBeVisible()
  await expect(page.locator('.window-frame')).toHaveCount(0)

  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
  expect(browserErrors).toEqual([])
})
