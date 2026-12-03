import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import i18n from '../../app/i18n'
import type { LocalizedError } from '../../app/localizedError'
import { lastProject, restoreProject, storageError, storeProject, type Project } from './storage'
import { releaseAsset, type MediaAsset } from '../media-library/importMedia'
import type { Composition } from '../timeline/composition'

type Loaded = { project: Project; assets: MediaAsset[] }
type Snapshot = { id: string; name: string; composition: Composition; assets: MediaAsset[] }
type SaveState = { snapshot: Snapshot; status: 'saving' | 'saved' | 'failed' }

export function useProjectAutosave(composition: Composition, assets: MediaAsset[],
  apply: (loaded: Loaded) => void, reportError: (message: LocalizedError) => void) {
  const [id, setId] = useState<string>(() => crypto.randomUUID())
  const [name, setName] = useState(() => i18n.t('common.untitled'))
  const [ready, setReady] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>()
  const onRestore = useEffectEvent(apply)
  const onRestoreError = useEffectEvent(reportError)
  const sequence = useRef(0)
  const timer = useRef<number | undefined>(undefined)
  const last = saveState?.snapshot
  const unchanged = last?.id === id && last.name === name && last.composition === composition && last.assets === assets
  const status = !ready ? 'opening' : unchanged && saveState ? saveState.status : 'unsaved'

  useEffect(() => {
    let canceled = false
    async function restore() {
      try {
        const active = await lastProject()
        const loaded = active ? await restoreProject(active) : undefined
        if (canceled) {
          loaded?.assets.forEach(releaseAsset)
          return
        }
        if (loaded) {
          const { project, assets } = loaded
          setId(project.id)
          setName(project.name)
          onRestore(loaded)
          setSaveState({ snapshot: { ...project, assets }, status: 'saved' })
        }
      } catch (error) {
        if (!canceled) onRestoreError(storageError(error))
      } finally {
        if (!canceled) setReady(true)
      }
    }
    void restore()
    return () => { canceled = true }
  }, [])

  const save = useCallback(async () => {
    if (!ready) return false
    window.clearTimeout(timer.current)
    const revision = ++sequence.current
    const snapshot = { id, name, composition, assets }
    setSaveState({ snapshot, status: 'saving' })
    try {
      await storeProject({ id, name: name.trim() || i18n.t('common.untitled'), composition, updatedAt: Date.now() }, assets)
      if (revision === sequence.current) setSaveState({ snapshot, status: 'saved' })
      return true
    } catch (error) {
      if (revision === sequence.current) {
        setSaveState({ snapshot, status: 'failed' })
        reportError(storageError(error))
      }
      return false
    }
  }, [id, name, ready, composition, assets, reportError])

  useEffect(() => {
    if (!ready) return
    timer.current = window.setTimeout(() => { void save() }, 450)
    return () => window.clearTimeout(timer.current)
  }, [ready, save])

  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (ready && status !== 'saved' && (composition.clips.length || assets.length || name !== i18n.t('common.untitled', { lng: 'en' }) && name !== i18n.t('common.untitled', { lng: 'es' }))) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [ready, status, composition.clips.length, assets.length, name])

  function switchProject(next: Project) {
    sequence.current++
    window.clearTimeout(timer.current)
    setId(next.id)
    setName(next.name)
  }

  return { id, name, setName, ready, status, save, switchProject }
}

