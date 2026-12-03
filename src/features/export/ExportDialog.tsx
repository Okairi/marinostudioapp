import { formatError, LocalizedError } from '../../app/localizedError'
import { useTranslation } from 'react-i18next'
import { useEffect, useRef, useState } from 'react'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, TextField } from '@mui/material'
import type { MediaAsset } from '../media-library/importMedia'
import type { Composition } from '../timeline/composition'
import type { ExportSettings } from './exportComposition'

export function ExportDialog({ fullScreen, name, composition, assets, onClose }: {
  fullScreen: boolean
  name: string
  composition: Composition
  assets: MediaAsset[]
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [settings, setSettings] = useState<ExportSettings>({ name, format: 'mp4', resolution: 720 })
  const [status, setStatus] = useState<{ progress: number; phase: string }>()
  const [error, setError] = useState<LocalizedError>()
  const [canceled, setCanceled] = useState(false)
  const [download, setDownload] = useState<{ url: string; name: string }>()
  const controller = useRef<AbortController | undefined>(undefined)
  const url = useRef<string | undefined>(undefined)

  useEffect(() => () => {
    controller.current?.abort()
    if (url.current) URL.revokeObjectURL(url.current)
  }, [])

  async function start() {
    const current = new AbortController()
    controller.current = current
    setStatus({ progress: 0, phase: 'export.preparing' })
    setError(undefined)
    setCanceled(false)
    setDownload(undefined)
    if (url.current) URL.revokeObjectURL(url.current)
    url.current = undefined
    try {
      const { exportComposition } = await import('./exportComposition')
      const video = await exportComposition(composition, assets, settings, current.signal, (progress, phase) =>
        setStatus({ progress, phase }))
      if (current.signal.aborted) return
      if (url.current) URL.revokeObjectURL(url.current)
      url.current = URL.createObjectURL(video)
      const filename = settings.name.trim().replace(/[\\/:*?"<>|]/g, '_').replace(/\.(mp4|webm)$/i, '') || t('brand.name')
      setDownload({ url: url.current, name: filename + '.' + settings.format })
    } catch (failure) {
      if (!current.signal.aborted) setError(failure instanceof LocalizedError ? failure : new LocalizedError('errors.exportUnexpected', {}, { cause: failure }))
    } finally {
      if (controller.current === current) {
        controller.current = undefined
        setStatus(undefined)
      }
    }
  }

  return (
    <Dialog open fullWidth fullScreen={fullScreen} maxWidth="xs" onClose={status ? undefined : onClose} aria-labelledby="export-title">
      <DialogTitle id="export-title">{t('export.heading')}</DialogTitle>
      <DialogContent className="export-fields" >
        <TextField  style={{marginTop:"1rem"}} label={t('export.name')} size="small" value={settings.name} disabled={!!status}
          onChange={(event) => setSettings({ ...settings, name: event.target.value })} />
        <TextField select label={t('export.format')} size="small" value={settings.format} disabled={!!status}
          onChange={(event) => setSettings({ ...settings, format: event.target.value as ExportSettings['format'] })}>
          <MenuItem value="mp4">MP4</MenuItem><MenuItem value="webm">WebM</MenuItem>
        </TextField>
        <TextField select label={t('export.resolution')} size="small" value={settings.resolution} disabled={!!status}
          onChange={(event) => setSettings({ ...settings, resolution: Number(event.target.value) as ExportSettings['resolution'] })}>
          <MenuItem value={480}>480p</MenuItem><MenuItem value={720}>720p</MenuItem><MenuItem value={1080}>1080p</MenuItem>
        </TextField>
        {status && <div role="status">
          <p>{t(status.phase)} · {Math.floor(status.progress)}%</p>
          <LinearProgress variant="determinate" value={status.progress} aria-label={t('export.progress')} />
        </div>}
        {error && <Alert severity="error">{formatError(error, t)}</Alert>}
        {canceled && !status && <Alert severity="info">{t('export.canceled')}</Alert>}
        {download && !status && <Alert severity="success">{t('export.complete')}</Alert>}
      </DialogContent>
      <DialogActions>
        {status ? <Button onClick={() => { controller.current?.abort(); setCanceled(true) }}>{t('export.cancel')}</Button> : <>
          <Button onClick={onClose}>{t('common.close')}</Button>
          {download && <Button component="a" href={download.url} download={download.name}>{t('export.download')}</Button>}
          <Button variant="contained" onClick={() => { void start() }}>{t('common.export')}</Button>
        </>}
      </DialogActions>
    </Dialog>
  )
}
