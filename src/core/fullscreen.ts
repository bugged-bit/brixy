export function isFullscreenSupported(): boolean {
  return typeof document !== 'undefined' && document.fullscreenEnabled === true
}

export async function enterFullscreen(): Promise<boolean> {
  if (!isFullscreenSupported()) return false
  if (document.fullscreenElement) return true

  try {
    await document.documentElement.requestFullscreen()
    return true
  } catch {
    return false
  }
}
