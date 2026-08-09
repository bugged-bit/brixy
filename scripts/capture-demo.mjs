import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { chromium } from '@playwright/test'

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173'
const assets = path.resolve('docs/assets')
const videoDir = await mkdtemp(path.join(os.tmpdir(), 'brixy-demo-'))
const output = path.join(assets, 'brixy-demo.webm')
const pace = Number(process.env.BRIXY_DEMO_PACE ?? '1')
await mkdir(assets, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome' })
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
})
await context.addInitScript(() => globalThis.localStorage.clear())
const page = await context.newPage()
const video = page.video()
const hold = (milliseconds) => page.waitForTimeout(milliseconds * pace)

try {
  await page.goto(baseURL)
  await page.getByRole('button', { name: 'Power on' }).click()
  await page.getByRole('button', { name: 'Application index' }).waitFor()
  await page.getByLabel('BRIXY assistant').waitFor()
  await hold(3_000)

  await page.getByRole('button', { name: 'Guide me' }).click()
  await hold(4_000)
  await page.getByRole('button', { name: 'Show me', exact: true }).click()
  await page.locator('.brixy-guide-spotlight[data-target="desktop.downloads"]').waitFor()
  await hold(4_000)

  await page.getByRole('button', { name: 'Downloads', exact: true }).dblclick()
  await hold(3_000)
  await page.getByRole('button', { name: 'Ask BRIXY to tidy' }).click()
  await hold(4_000)
  await page.locator('[data-brixy-target="cleanup.exclude"]').uncheck()
  await hold(3_000)
  await page.getByRole('button', { name: 'Move 11 items' }).click()
  const undo = page.getByLabel('BRIXY assistant').getByRole('button', { name: 'Undo that move' })
  await undo.waitFor()
  await hold(4_000)
  await undo.click()
  await hold(3_000)

  await page.getByRole('button', { name: 'Show me', exact: true }).click()
  await hold(3_000)
  await page.getByRole('button', { name: 'Notes', exact: true }).click()
  await hold(2_000)
  await page.getByRole('button', { name: 'New note' }).click()
  await hold(2_000)
  await page.locator('[data-brixy-target="notes.editor"]').pressSequentially(
    'BRIXY showed me where to write. Autosave handled the rest.',
    { delay: 35 },
  )
  await page.getByText('SAVED LOCALLY', { exact: true }).waitFor()
  await hold(4_000)

  await page.getByRole('button', { name: 'Do it for me' }).click()
  await hold(3_000)
  await page.getByRole('button', { name: 'Allow once' }).click()
  await page.getByRole('region', { name: 'Music window' }).waitFor()
  await hold(5_000)
  await page.getByRole('button', { name: 'Dismiss BRIXY' }).click()
  await hold(5_000)
} finally {
  await context.close()
  if (video) await video.saveAs(output)
  await browser.close()
  await rm(videoDir, { recursive: true, force: true })
}

console.log(`Saved ${output}`)
