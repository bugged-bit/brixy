import { copyFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173'
const assets = path.resolve('docs/assets')
const publicAssets = path.resolve('public/assets')
await Promise.all([mkdir(assets, { recursive: true }), mkdir(publicAssets, { recursive: true })])

const browser = await chromium.launch({ channel: 'chrome' })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
await context.addInitScript(() => globalThis.localStorage.clear())
const page = await context.newPage()
const shot = (name) => page.screenshot({ path: path.join(assets, name), type: 'jpeg', quality: 91 })

try {
  await page.goto(baseURL)
  await page.getByRole('button', { name: 'Power on' }).click()
  await page.getByRole('button', { name: 'Application index' }).waitFor()
  await page.getByLabel('BRIXY assistant').waitFor()
  await page.waitForTimeout(100)
  await shot('01-first-hello.jpg')

  await page.getByRole('button', { name: 'Guide me' }).click()
  await shot('03-guide-choices.jpg')
  await page.getByRole('button', { name: 'Show me', exact: true }).click()
  await page.locator('.brixy-guide-spotlight[data-target="desktop.downloads"]').waitFor()
  await page.waitForTimeout(100)
  await shot('02-spotlight-control.jpg')

  await page.setViewportSize({ width: 1250, height: 1000 })
  await page.waitForTimeout(100)
  await shot('banner-5x4.jpg')
  await copyFile(path.join(assets, 'banner-5x4.jpg'), path.join(publicAssets, 'banner-5x4.jpg'))
  await page.setViewportSize({ width: 1440, height: 900 })

  await page.getByRole('button', { name: 'Downloads', exact: true }).dblclick()
  await page.getByRole('button', { name: 'Ask BRIXY to tidy' }).click()
  await page.locator('[data-brixy-target="cleanup.exclude"]').uncheck()
  await page.locator('.brixy-guide-spotlight[data-target="cleanup.apply"]').waitFor()
  await shot('04-cleanup-undo.jpg')
  await page.getByRole('button', { name: 'Move 11 items' }).click()
  await page.getByRole('button', { name: 'Undo that move' }).click()

  await page.getByRole('button', { name: 'Show me', exact: true }).click()
  await page.getByRole('button', { name: 'Notes', exact: true }).click()
  await page.getByRole('button', { name: 'New note' }).click()
  await page.locator('[data-brixy-target="notes.editor"]').fill('BRIXY showed me where to write. Autosave handled the rest.')
  await page.getByText('UNSAVED').waitFor()
  await page.getByText('SAVED LOCALLY').waitFor()
  await shot('05-notes-autosave.jpg')

  await page.getByRole('button', { name: 'Do it for me' }).click()
  await page.getByRole('button', { name: 'Allow once' }).click()
  await page.getByRole('region', { name: 'Music window' }).waitFor()
  await shot('06-workspace-complete.jpg')
} finally {
  await browser.close()
}
