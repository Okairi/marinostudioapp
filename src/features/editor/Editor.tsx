import { formatError, LocalizedError } from '../../app/localizedError'
import { useTranslation } from 'react-i18next'
import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import {
  Alert, Backdrop, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, Snackbar, Switch, useMediaQuery, useTheme,
} from '@mui/material'
import type { ThemeMode } from '../../app/theme/theme'
import { ExportDialog } from '../export/ExportDialog'
import { Inspector } from '../inspector/Inspector'
import { isFileDrag } from '../media-library/fileDrag'
import { MediaLibrary } from '../media-library/MediaLibrary'
import { useMediaLibrary } from '../media-library/useMediaLibrary'
import type { MediaAsset } from '../media-library/importMedia'
import { CompositionPreview } from '../preview/CompositionPreview'
import { usePlaybackClock } from '../preview/playbackClock'
import { Preview } from '../preview/Preview'
import { ProjectsDialog } from '../projects/ProjectsDialog'
import { deleteProject, listProjects, restoreProject, storageError, type Project } from '../projects/storage'
import { useProjectAutosave } from '../projects/useProjectAutosave'
import {
  accepts, changeSpeed, durationOf, emptyComposition, endOf, mediaClip, placeClip, replaceClip, snapTime, splitClip, textClip, trimClip,
  type Clip, type Composition, type Track, type TrackKind,
} from '../timeline/composition'
import { useComposition } from '../timeline/history'
import { Timeline } from '../timeline/Timeline'
import { EditorWorkspace, type WorkspaceLayout, type WorkspacePanel } from './EditorWorkspace'
import { Toolbar } from './Toolbar'

export function Editor({ mode, onToggleTheme }: { mode: ThemeMode; onToggleTheme: () => void }) {
  const { t } = useTranslation()
  const { breakpoints } = useTheme()
  const mobile = useMediaQuery(breakpoints.down('sm'))
  const compact = useMediaQuery(breakpoints.down('lg'))
  const layout: WorkspaceLayout = mobile ? 'mobile' : compact ? 'tablet' : 'desktop'
  const [panel, setPanel] = useState<WorkspacePanel>()
  const [history, dispatch] = useComposition()
  const composition = history.current
  const [selection, setSelection] = useState<string>()
  const selected = composition.clips.find((clip) => clip.id === selection)
  const [source, setSource] = useState(false)
  const [settings, setSettings] = useState(false)
  const [showGrid, setShowGrid] = useState(true)
  const [busy, setBusy] = useState(false)
  const [projects, setProjects] = useState<Project[]>()
  const [exporting, setExporting] = useState(false)
  const [errors, setErrors] = useState<{ id: string; message: LocalizedError }[]>([])
  const duration = durationOf(composition)
  const clock = usePlaybackClock(duration)

  const reportError = useCallback((message: LocalizedError) => {
    const error = { id: crypto.randomUUID(), message }
    setErrors((current) => [...current, error])
  }, [])

  const library = useMediaLibrary(reportError)

  function apply(next: Composition, assets: MediaAsset[]) {
    clock.pause()
    clock.seek(0)
    dispatch({ type: 'reset', composition: next })
    library.reset(assets)
    setSource(false)
    setSelection(undefined)
    setPanel(undefined)
  }

  const session = useProjectAutosave(composition, library.assets, (loaded) => apply(loaded.project.composition, loaded.assets), reportError)

  function edit(update: (current: Composition) => Composition) {
    dispatch({ type: 'edit', update })
  }

  function select(id: string) {
    setSelection(id)
    setSource(false)
  }

  function addTrack(kind: TrackKind) {
    const id = crypto.randomUUID()
    edit((current) => ({
      ...current,
      tracks: [...current.tracks, { id, kind, name: (kind === 'audio' ? 'Audio ' : 'Visual ') + (current.tracks.length + 1) }],
    }))
  }

  function addAsset(id: string, trackId?: string, start?: number) {
    const asset = library.assets.find((item) => item.id === id)
    if (!asset) return
    const defaultTrack = composition.tracks.find((track) => track.id === (asset.kind === 'audio' ? 'audio' : 'video'))
    const existing = trackId ? composition.tracks.find((track) => track.id === trackId)
      : defaultTrack ?? composition.tracks.find((track) => accepts(track, asset.kind))
    const track: Track = existing ?? {
      id: crypto.randomUUID(), name: asset.kind === 'audio' ? 'Audio' : 'Visual', kind: asset.kind === 'audio' ? 'audio' : 'visual',
    }
    if (!accepts(track, asset.kind)) return
    const clip = mediaClip(asset, track.id)
    const at = start ?? composition.clips.filter((item) => item.trackId === track.id).reduce((end, item) => Math.max(end, endOf(item)), 0)
    edit((current) => placeClip(existing ? current : { ...current, tracks: [...current.tracks, track] }, clip, track.id, at))
    select(clip.id)
  }

  function addTitle() {
    const existing = composition.tracks.find((track) => track.id === 'titles')
    const track: Track = existing ?? { id: crypto.randomUUID(), kind: 'visual', name: 'Titles' }
    const clip = { ...textClip(track.id), content: t('editor.title') }
    const at = clock.get().time
    edit((current) => placeClip(existing ? current : { ...current, tracks: [track, ...current.tracks] }, clip, track.id, at))
    select(clip.id)
  }

  function split(clip: Clip) {
    const id = crypto.randomUUID()
    const time = clock.get().time
    edit((current) => splitClip(current, clip, time, id))
  }

  function duplicate(clip: Clip) {
    const copy = { ...clip, id: crypto.randomUUID() }
    edit((current) => placeClip(current, copy, clip.trackId, endOf(clip)))
    select(copy.id)
  }

  function removeClip(clip: Clip) {
    edit((current) => ({ ...current, clips: current.clips.filter((item) => item.id !== clip.id) }))
  }

  function removeAsset(id: string) {
    if (composition.clips.some((clip) => clip.kind !== 'text' && clip.assetId === id)) {
      reportError(new LocalizedError('errors.assetInUse'))
      return
    }
    dispatch({ type: 'remove-asset', id })
    library.remove(id)
  }

  async function switchTo(action: () => Promise<{ project: Project; assets: MediaAsset[] } | undefined>) {
    if (busy || !session.ready) return
    setBusy(true)
    clock.pause()
    try {
      if (!await session.save()) return
      const next = await action()
      if (!next) return
      session.switchProject(next.project)
      apply(next.project.composition, next.assets)
      setProjects(undefined)
    } catch (error) {
      reportError(error instanceof LocalizedError ? error : storageError(error))
    } finally {
      setBusy(false)
    }
  }

  function newProject() {
    void switchTo(async () => ({
      project: { id: crypto.randomUUID(), name: t('common.untitled'), composition: emptyComposition(), updatedAt: Date.now() },
      assets: [],
    }))
  }

  async function openProjects() {
    if (busy || !session.ready) return
    setBusy(true)
    clock.pause()
    try {
      await session.save()
      setProjects(await listProjects())
    } catch (error) {
      reportError(storageError(error))
    } finally {
      setBusy(false)
    }
  }

  async function removeProject(id: string) {
    setBusy(true)
    try {
      if (id === session.id) {
        session.switchProject({ id: crypto.randomUUID(), name: t('common.untitled'), composition, updatedAt: Date.now() })
        apply(emptyComposition(), [])
      }
      await deleteProject(id)
      setProjects(await listProjects())
    } catch (error) {
      reportError(storageError(error))
    } finally {
      setBusy(false)
    }
  }

  const handleShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (busy || !session.ready || projects || settings || exporting || (mobile && panel) || event.defaultPrevented ||
      (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable], [role="combobox"], [role="slider"], [role="menu"]'))) return
    const command = event.ctrlKey || event.metaKey
    const key = event.key.toLowerCase()
    if (command && key === 'z') dispatch({ type: event.shiftKey ? 'redo' : 'undo' })
    else if (command && key === 's') void session.save()
    else if (command && key === 'd' && selected) duplicate(selected)
    else if (!command && key === 's' && selected) split(selected)
    else if (!command && key === 'delete' && selected) removeClip(selected)
    else if (key === 'escape') setSelection(undefined)
    else if (key === ' ' && !source && !(event.target instanceof HTMLButtonElement)) clock.toggle()
    else return
    event.preventDefault()
  })

  useEffect(() => {
    function preventFileNavigation(event: DragEvent) {
      if (isFileDrag(event)) event.preventDefault()
    }
    const shortcut = (event: KeyboardEvent) => handleShortcut(event)
    window.addEventListener('dragover', preventFileNavigation)
    window.addEventListener('drop', preventFileNavigation)
    window.addEventListener('keydown', shortcut)
    return () => {
      window.removeEventListener('dragover', preventFileNavigation)
      window.removeEventListener('drop', preventFileNavigation)
      window.removeEventListener('keydown', shortcut)
    }
  }, [])

  return (
    <main className="editor" data-layout={layout}>
      <Toolbar mobile={mobile} name={session.name} onNameChange={session.setName} onSettings={() => setSettings(true)} mode={mode} onToggleTheme={onToggleTheme}
        onNew={newProject} onOpen={() => { void openProjects() }} onSave={() => { void session.save() }}
        onUndo={() => dispatch({ type: 'undo' })} onRedo={() => dispatch({ type: 'redo' })}
        canUndo={!!history.past.length} canRedo={!!history.future.length}
        canExport={duration > 0} onExport={() => { clock.pause(); setExporting(true) }} saveStatus={t('projects.' + session.status)} />
      <EditorWorkspace layout={layout} panel={panel} onPanel={setPanel} onAddTitle={addTitle} onSettings={() => setSettings(true)}
        media={
          <MediaLibrary assets={library.assets} selectedId={library.selected?.id} pending={library.pending} compact={compact} drawer={mobile}
            onImport={library.addFiles} onSelect={(id) => { library.select(id); clock.pause(); setSource(true); if (mobile) setPanel(undefined) }}
            onRemove={removeAsset} onAdd={(id) => { addAsset(id); if (mobile) setPanel(undefined) }}
            onAssetDrop={(id, trackId, time, threshold) => addAsset(id, trackId,
              snapTime(time, [0, clock.get().time, ...composition.clips.flatMap((clip) => [clip.start, endOf(clip)])], threshold))} />
        }
        preview={
          source && library.selected ? (
            <Preview key={library.selected.id} asset={library.selected} onError={reportError} onComposition={() => setSource(false)} />
          ) : <CompositionPreview composition={composition} assets={library.assets} clock={clock} onError={reportError}
            sourceAvailable={!!library.selected} onSource={() => { clock.pause(); setSource(true) }} />
        }
        properties={
          <Inspector key={selected?.id} aspect={composition.aspect} clip={selected}
            onAspect={(aspect) => edit((current) => aspect === current.aspect ? current : { ...current, aspect })}
            onChange={(clip) => edit((current) => replaceClip(current, clip))}
            onSpeed={(clip, speed) => edit((current) => changeSpeed(current, clip, speed))} />
        }
        timeline={
          <Timeline composition={composition} assets={library.assets} selected={selected} showGrid={showGrid} clock={clock} compact={compact}
            onSelect={select}
            onMove={(clip, trackId, start) => edit((current) => placeClip(current, clip, trackId, start))}
            onTrim={(clip, side, time) => {
              const media = clip.kind === 'text' ? undefined : library.assets.find((asset) => asset.id === clip.assetId)
              edit((current) => trimClip(current, clip, side, time, (media?.duration ?? Infinity) * 1000))
            }}
            onAddText={addTitle} onAddTrack={addTrack} onSplit={split} onDuplicate={duplicate} onDelete={removeClip}
            onMoveTrack={(id, direction) => edit((current) => {
              const index = current.tracks.findIndex((track) => track.id === id)
              const target = index + direction
              if (index < 0 || target < 0 || target >= current.tracks.length) return current
              const tracks = [...current.tracks]
              ;[tracks[index], tracks[target]] = [tracks[target], tracks[index]]
              return { ...current, tracks }
            })}
            onRemoveTrack={(id) => edit((current) => ({
              ...current, tracks: current.tracks.filter((track) => track.id !== id), clips: current.clips.filter((clip) => clip.trackId !== id),
            }))} />
        }
      />
      {projects && <ProjectsDialog fullScreen={mobile} projects={projects} onClose={() => setProjects(undefined)}
        onOpen={(id) => { void switchTo(() => restoreProject(id)) }}
        onDelete={(id) => { void removeProject(id) }}
        onDemo={() => { void switchTo(async () => {
          const { createDemo } = await import('../projects/demo')
          const demo = await createDemo(new AbortController().signal)
          return { project: { id: crypto.randomUUID(), name: 'After the light', composition: demo.composition, updatedAt: Date.now() }, assets: demo.assets }
        }) }} />}
      {exporting && <ExportDialog fullScreen={mobile} name={session.name} composition={composition} assets={library.assets} onClose={() => setExporting(false)} />}
      <Backdrop open={busy || !session.ready} sx={(theme) => ({ zIndex: theme.zIndex.modal + 1 })}>
        <CircularProgress aria-label={t('projects.loading')} />
      </Backdrop>
      <Snackbar key={errors[0]?.id} open={errors.length > 0} autoHideDuration={6500} onClose={(_, reason) => {
        if (reason !== 'clickaway') setErrors((current) => current.slice(1))
      }}>
        <Alert severity="error" closeText={t('common.close')} onClose={() => setErrors((current) => current.slice(1))}>{errors[0] && formatError(errors[0].message, t)}</Alert>
      </Snackbar>
      <Dialog open={settings} onClose={() => setSettings(false)} aria-labelledby="settings-title">
        <DialogTitle id="settings-title">{t('common.workspaceSettings')}</DialogTitle>
        <DialogContent>
          <FormControlLabel control={<Switch checked={showGrid} onChange={(_, checked) => setShowGrid(checked)} />} label={t('editor.grid')} />
        </DialogContent>
        <DialogActions><Button onClick={() => setSettings(false)}>{t('common.done')}</Button></DialogActions>
      </Dialog>
    </main>
  )
}
