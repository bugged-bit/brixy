import { makeId } from './ids'
import { IDS } from './seed'
import type { FileNode, NodeId, Result, VfsNode } from './types'

export function childrenOf(
  nodes: Record<NodeId, VfsNode>,
  parentId: NodeId,
  includeHidden = false,
  includeDeleted = false,
): VfsNode[] {
  return Object.values(nodes)
    .filter((node) =>
      node.parentId === parentId
      && (includeHidden || !node.hidden)
      && (includeDeleted || !node.deletedAt),
    )
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1
      return a.name.localeCompare(b.name, undefined, { numeric: true })
    })
}

export function getPath(nodes: Record<NodeId, VfsNode>, nodeId: NodeId): string {
  const names: string[] = []
  let cursor = nodes[nodeId]
  while (cursor && cursor.parentId) {
    names.unshift(cursor.name)
    cursor = nodes[cursor.parentId]
  }
  return `/${names.join('/')}`
}

export function resolvePath(
  nodes: Record<NodeId, VfsNode>,
  path: string,
  cwd: NodeId = IDS.root,
): VfsNode | undefined {
  if (!path.trim() || path === '.') return nodes[cwd]
  let current: VfsNode | undefined = path.startsWith('/') ? nodes[IDS.root] : nodes[cwd]
  const segments = path.split('/').filter(Boolean)
  for (const segment of segments) {
    if (segment === '.') continue
    if (segment === '..') {
      current = current?.parentId ? nodes[current.parentId] : nodes[IDS.root]
      continue
    }
    if (!current || current.kind !== 'folder') return undefined
    current = Object.values(nodes).find((node) =>
      node.parentId === current?.id
      && !node.deletedAt
      && node.name.toLowerCase() === segment.toLowerCase(),
    )
  }
  return current
}

function validName(name: string): boolean {
  return Boolean(name.trim()) && !/[\\/:*?"<>|]/.test(name)
}

function collides(
  nodes: Record<NodeId, VfsNode>,
  parentId: NodeId,
  name: string,
  excludingId?: NodeId,
): boolean {
  return Object.values(nodes).some((node) =>
    node.id !== excludingId
    && node.parentId === parentId
    && !node.deletedAt
    && node.name.toLowerCase() === name.trim().toLowerCase(),
  )
}

export function createNode(
  nodes: Record<NodeId, VfsNode>,
  parentId: NodeId,
  name: string,
  kind: 'file' | 'folder',
  mimeType = 'text/plain',
): Result<{ nodes: Record<NodeId, VfsNode>; node: VfsNode }> {
  const parent = nodes[parentId]
  if (!parent || parent.kind !== 'folder') {
    return { ok: false, error: { code: 'NOT_FOUND', message: 'Destination folder does not exist.' } }
  }
  if (!validName(name)) {
    return { ok: false, error: { code: 'INVALID_NAME', message: 'That name contains unsupported characters.' } }
  }
  if (collides(nodes, parentId, name)) {
    return { ok: false, error: { code: 'NAME_EXISTS', message: `${name.trim()} already exists here.` } }
  }
  const now = new Date().toISOString()
  const id = makeId(kind)
  const node: VfsNode = kind === 'folder'
    ? { id, parentId, name: name.trim(), kind: 'folder', createdAt: now, modifiedAt: now }
    : { id, parentId, name: name.trim(), kind: 'file', createdAt: now, modifiedAt: now, mimeType, content: '', size: 0 }
  return { ok: true, value: { nodes: { ...nodes, [id]: node }, node } }
}

export function renameNode(
  nodes: Record<NodeId, VfsNode>,
  nodeId: NodeId,
  name: string,
): Result<Record<NodeId, VfsNode>> {
  const node = nodes[nodeId]
  if (!node?.parentId) {
    return { ok: false, error: { code: 'NOT_FOUND', message: 'Item cannot be renamed.' } }
  }
  if (!validName(name)) {
    return { ok: false, error: { code: 'INVALID_NAME', message: 'That name contains unsupported characters.' } }
  }
  if (collides(nodes, node.parentId, name, nodeId)) {
    return { ok: false, error: { code: 'NAME_EXISTS', message: `${name.trim()} already exists here.` } }
  }
  return {
    ok: true,
    value: {
      ...nodes,
      [nodeId]: { ...node, name: name.trim(), modifiedAt: new Date().toISOString() },
    },
  }
}

function isDescendant(nodes: Record<NodeId, VfsNode>, possibleChild: NodeId, parent: NodeId): boolean {
  let cursor = nodes[possibleChild]
  while (cursor?.parentId) {
    if (cursor.parentId === parent) return true
    cursor = nodes[cursor.parentId]
  }
  return false
}

export function moveNode(
  nodes: Record<NodeId, VfsNode>,
  nodeId: NodeId,
  targetFolderId: NodeId,
): Result<Record<NodeId, VfsNode>> {
  const node = nodes[nodeId]
  const target = nodes[targetFolderId]
  if (!node || !target || target.kind !== 'folder') {
    return { ok: false, error: { code: 'NOT_FOUND', message: 'Item or destination is missing.' } }
  }
  if (node.id === target.id || (node.kind === 'folder' && isDescendant(nodes, target.id, node.id))) {
    return { ok: false, error: { code: 'INVALID_MOVE', message: 'A folder cannot be moved inside itself.' } }
  }
  if (collides(nodes, targetFolderId, node.name, nodeId)) {
    return { ok: false, error: { code: 'NAME_EXISTS', message: `${node.name} already exists there.` } }
  }
  return {
    ok: true,
    value: {
      ...nodes,
      [nodeId]: {
        ...node,
        parentId: targetFolderId,
        modifiedAt: new Date().toISOString(),
        deletedAt: undefined,
        originalParentId: undefined,
      },
    },
  }
}

function copyName(nodes: Record<NodeId, VfsNode>, parentId: NodeId, original: string): string {
  const extensionIndex = original.lastIndexOf('.')
  const stem = extensionIndex > 0 ? original.slice(0, extensionIndex) : original
  const extension = extensionIndex > 0 ? original.slice(extensionIndex) : ''
  let candidate = `${stem} copy${extension}`
  let index = 2
  while (collides(nodes, parentId, candidate)) {
    candidate = `${stem} copy ${index}${extension}`
    index += 1
  }
  return candidate
}

export function duplicateNode(
  nodes: Record<NodeId, VfsNode>,
  nodeId: NodeId,
): Result<{ nodes: Record<NodeId, VfsNode>; nodeId: NodeId }> {
  const source = nodes[nodeId]
  if (!source?.parentId) {
    return { ok: false, error: { code: 'NOT_FOUND', message: 'Item cannot be duplicated.' } }
  }
  const next = { ...nodes }
  const now = new Date().toISOString()
  const clone = (current: VfsNode, parentId: NodeId, name = current.name): NodeId => {
    const id = makeId(current.kind)
    next[id] = {
      ...current,
      id,
      parentId,
      name,
      createdAt: now,
      modifiedAt: now,
      deletedAt: undefined,
      originalParentId: undefined,
    }
    if (current.kind === 'folder') {
      childrenOf(nodes, current.id, true).forEach((child) => clone(child, id))
    }
    return id
  }
  const id = clone(source, source.parentId, copyName(nodes, source.parentId, source.name))
  return { ok: true, value: { nodes: next, nodeId: id } }
}

export function deleteNode(
  nodes: Record<NodeId, VfsNode>,
  nodeId: NodeId,
): Result<Record<NodeId, VfsNode>> {
  const node = nodes[nodeId]
  if (!node?.parentId || node.id === IDS.trash) {
    return { ok: false, error: { code: 'NOT_FOUND', message: 'Item cannot be deleted.' } }
  }
  const now = new Date().toISOString()
  const next = { ...nodes }
  const mark = (id: NodeId) => {
    const current = next[id]
    if (!current) return
    next[id] = {
      ...current,
      deletedAt: now,
      originalParentId: current.parentId ?? undefined,
      parentId: IDS.trash,
      modifiedAt: now,
    }
    if (current.kind === 'folder') childrenOf(nodes, id, true).forEach((child) => mark(child.id))
  }
  mark(nodeId)
  return { ok: true, value: next }
}

export function restoreNode(
  nodes: Record<NodeId, VfsNode>,
  nodeId: NodeId,
): Result<Record<NodeId, VfsNode>> {
  const node = nodes[nodeId]
  if (!node?.deletedAt) {
    return { ok: false, error: { code: 'NOT_FOUND', message: 'Item is not in Trash.' } }
  }
  const parentId = node.originalParentId && nodes[node.originalParentId]
    ? node.originalParentId
    : IDS.root
  if (collides(nodes, parentId, node.name, node.id)) {
    return { ok: false, error: { code: 'NAME_EXISTS', message: `${node.name} already exists at its old location.` } }
  }
  return {
    ok: true,
    value: {
      ...nodes,
      [nodeId]: {
        ...node,
        parentId,
        deletedAt: undefined,
        originalParentId: undefined,
        modifiedAt: new Date().toISOString(),
      },
    },
  }
}

export function updateFile(
  nodes: Record<NodeId, VfsNode>,
  nodeId: NodeId,
  content: string,
): Result<Record<NodeId, VfsNode>> {
  const node = nodes[nodeId]
  if (!node || node.kind !== 'file') {
    return { ok: false, error: { code: 'NOT_FOUND', message: 'File no longer exists.' } }
  }
  const updated: FileNode = {
    ...node,
    content,
    size: content.length,
    modifiedAt: new Date().toISOString(),
  }
  return { ok: true, value: { ...nodes, [nodeId]: updated } }
}

export function searchNodes(
  nodes: Record<NodeId, VfsNode>,
  query: string,
  includeHidden = false,
): VfsNode[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return []
  return Object.values(nodes)
    .filter((node) => !node.deletedAt && (includeHidden || !node.hidden))
    .filter((node) => {
      const content = node.kind === 'file' ? node.content : ''
      return `${node.name} ${content}`.toLowerCase().includes(needle)
    })
    .slice(0, 40)
}
