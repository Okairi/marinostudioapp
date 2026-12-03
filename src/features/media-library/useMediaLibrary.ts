import { useEffect, useRef, useState } from 'react'
import { LocalizedError } from '../../app/localizedError'
import { importMedia, releaseAsset, type MediaAsset } from './importMedia'

export function useMediaLibrary(reportError: (message: LocalizedError) => void) {
  const [assets, setAssets] = useState<MediaAsset[]>([])
  const [selectedId, setSelectedId] = useState<string>()
  const [pending, setPending] = useState(0)
  const liveAssets = useRef(new Map<string, MediaAsset>())
  const controller = useRef<AbortController | null>(null)
  const queue = useRef(Promise.resolve())

  useEffect(() => {
    controller.current = new AbortController()
    const owned = liveAssets.current
    return () => {
      controller.current?.abort()
      owned.forEach(releaseAsset)
      owned.clear()
    }
  }, [])

  function reset(restored: MediaAsset[] = []) {
    controller.current?.abort()
    controller.current = new AbortController()
    queue.current = Promise.resolve()
    liveAssets.current.forEach(releaseAsset)
    liveAssets.current.clear()
    restored.forEach((asset) => liveAssets.current.set(asset.id, asset))
    setAssets(restored)
    setSelectedId(undefined)
    setPending(0)
  }

  function addFiles(files: File[]) {
    const signal = controller.current?.signal
    if (!files.length || !signal || signal.aborted) return
    setPending((count) => count + files.length)
    queue.current = queue.current.then(async () => {
      for (const file of files) {
        if (signal.aborted) break
        try {
          const asset = await importMedia(file, signal)
          if (signal.aborted) {
            releaseAsset(asset)
            break
          }
          liveAssets.current.set(asset.id, asset)
          setAssets((current) => [...current, asset])
        } catch (error) {
          if (!signal.aborted) {
            reportError(new LocalizedError('errors.importFile', {
              name: file.name,
              reason: error instanceof LocalizedError ? error : new LocalizedError('errors.readFile'),
            }, { cause: error }))
          }
        } finally {
          if (!signal.aborted) setPending((count) => count - 1)
        }
      }
    })
  }

  function remove(id: string) {
    const asset = liveAssets.current.get(id)
    if (!asset) return
    liveAssets.current.delete(id)
    releaseAsset(asset)
    setAssets((current) => current.filter((item) => item.id !== id))
    setSelectedId((current) => current === id ? undefined : current)
  }

  return { assets, pending, selected: assets.find(({ id }) => id === selectedId), select: setSelectedId, addFiles, remove, reset }
}

