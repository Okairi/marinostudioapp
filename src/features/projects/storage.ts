import { LocalizedError } from '../../app/localizedError'
import Dexie, { type Table } from 'dexie'
import type { MediaAsset } from '../media-library/importMedia'
import type { Composition } from '../timeline/composition'

export type Project = { id: string; name: string; composition: Composition; updatedAt: number }
type StoredAsset = Omit<MediaAsset, 'url' | 'thumbnailUrl'> & { projectId: string }

class ProjectDatabase extends Dexie {
  projects!: Table<Project, string>
  assets!: Table<StoredAsset, string[]>
  settings!: Table<{ key: string; value: string }, string>

  constructor() {
    super('framestudio')
    this.version(1).stores({ projects: 'id, updatedAt', assets: '[projectId+id], projectId', settings: 'key' })
  }
}

const db = new ProjectDatabase()

export const listProjects = () => db.projects.orderBy('updatedAt').reverse().toArray()
export const lastProject = async () => (await db.settings.get('active'))?.value

export async function storeProject(project: Project, assets: MediaAsset[]) {
  await db.transaction('rw', db.projects, db.assets, db.settings, async () => {
    const current = await db.assets.where('projectId').equals(project.id).primaryKeys()
    const stored = new Set(current.map((key) => key[1]))
    const live = new Set(assets.map((asset) => asset.id))
    const removed = current.filter((key) => !live.has(key[1]))
    const added = assets.filter((asset) => !stored.has(asset.id)).map((asset): StoredAsset => ({
      projectId: project.id,
      id: asset.id, kind: asset.kind, format: asset.format, name: asset.name, size: asset.size,
      duration: asset.duration, resolution: asset.resolution, file: asset.file, thumbnail: asset.thumbnail,
    }))
    if (removed.length) await db.assets.bulkDelete(removed)
    if (added.length) await db.assets.bulkAdd(added)
    await db.projects.put(project)
    await db.settings.put({ key: 'active', value: project.id })
  })
}

export async function restoreProject(id: string) {
  return db.transaction('r', db.projects, db.assets, async () => {
    const project = await db.projects.get(id)
    if (!project) return undefined
    const rows = await db.assets.where('projectId').equals(id).toArray()
    const assets = rows.map(({ projectId: _projectId, ...asset }): MediaAsset => {
      const url = URL.createObjectURL(asset.file)
      return { ...asset, url, thumbnailUrl: asset.thumbnail ? URL.createObjectURL(asset.thumbnail) : asset.kind === 'image' ? url : undefined }
    })
    return { project, assets }
  })
}

export async function deleteProject(id: string) {
  await db.transaction('rw', db.projects, db.assets, db.settings, async () => {
    await db.assets.where('projectId').equals(id).delete()
    await db.projects.delete(id)
    if ((await db.settings.get('active'))?.value === id) await db.settings.delete('active')
  })
}

export function storageError(error: unknown) {
  return new LocalizedError(error instanceof Error && error.name === 'QuotaExceededError'
    ? 'errors.storageFull'
    : 'errors.storageUnavailable', {}, { cause: error })
}
