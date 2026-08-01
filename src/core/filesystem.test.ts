import { describe, expect, it } from 'vitest'
import {
  childrenOf,
  createNode,
  deleteNode,
  duplicateNode,
  moveNode,
  renameNode,
  restoreNode,
} from './filesystem'
import { IDS, createSeedNodes } from './seed'

describe('virtual filesystem', () => {
  it('creates files and rejects sibling name collisions', () => {
    const seed = createSeedNodes()
    const created = createNode(seed, IDS.documents, 'plan.txt', 'file')
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const collision = createNode(created.value.nodes, IDS.documents, 'PLAN.txt', 'file')
    expect(collision).toEqual(expect.objectContaining({ ok: false, error: expect.objectContaining({ code: 'NAME_EXISTS' }) }))
  })

  it('renames and moves nodes', () => {
    const renamed = renameNode(createSeedNodes(), 'note-field', 'field manual.txt')
    expect(renamed.ok).toBe(true)
    if (!renamed.ok) return
    const moved = moveNode(renamed.value, 'note-field', IDS.downloads)
    expect(moved.ok).toBe(true)
    if (moved.ok) {
      expect(moved.value['note-field'].name).toBe('field manual.txt')
      expect(moved.value['note-field'].parentId).toBe(IDS.downloads)
    }
  })

  it('rejects moving a folder into its descendant', () => {
    const moved = moveNode(createSeedNodes(), IDS.documents, IDS.notes)
    expect(moved).toEqual(expect.objectContaining({ ok: false, error: expect.objectContaining({ code: 'INVALID_MOVE' }) }))
  })

  it('duplicates with numbered copy suffixes', () => {
    const seed = createSeedNodes()
    const first = duplicateNode(seed, 'note-field')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.value.nodes[first.value.nodeId].name).toBe('field notes copy.txt')
    const second = duplicateNode(first.value.nodes, 'note-field')
    expect(second.ok).toBe(true)
    if (second.ok) expect(second.value.nodes[second.value.nodeId].name).toBe('field notes copy 2.txt')
  })

  it('soft deletes and restores to the original folder', () => {
    const removed = deleteNode(createSeedNodes(), 'note-field')
    expect(removed.ok).toBe(true)
    if (!removed.ok) return
    expect(removed.value['note-field'].parentId).toBe(IDS.trash)
    expect(removed.value['note-field'].deletedAt).toBeTruthy()
    const restored = restoreNode(removed.value, 'note-field')
    expect(restored.ok).toBe(true)
    if (restored.ok) expect(restored.value['note-field'].parentId).toBe(IDS.notes)
  })

  it('seeds a messy 14-item Downloads folder', () => {
    expect(childrenOf(createSeedNodes(), IDS.downloads)).toHaveLength(14)
  })
})
