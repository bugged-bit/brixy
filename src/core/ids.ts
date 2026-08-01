export function makeId(prefix: string): string {
  return `${prefix}-${globalThis.crypto.randomUUID()}`
}
