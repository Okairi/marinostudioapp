import { useTranslation } from 'react-i18next'
import { useRef, useState, type DragEvent, type PointerEvent } from 'react'
import { Box, Button, LinearProgress, ListItemButton, MenuItem, TextField } from '@mui/material'
import AudiotrackOutlined from '@mui/icons-material/AudiotrackOutlined'
import Add from '@mui/icons-material/Add'
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined'
import PermMediaOutlined from '@mui/icons-material/PermMediaOutlined'
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined'
import { Tool } from '../editor/Tool'
import { isFileDrag } from './fileDrag'
import { formatSize, formatTime } from './formatMedia'
import { acceptedFiles, type MediaAsset, type MediaKind } from './importMedia'

export function MediaLibrary({ assets, selectedId, pending, compact, drawer, onImport, onSelect, onRemove, onAdd, onAssetDrop }: {
  assets: MediaAsset[]
  selectedId?: string
  pending: number
  compact: boolean
  drawer: boolean
  onImport: (files: File[]) => void
  onSelect: (id: string) => void
  onRemove: (id: string) => void
  onAdd: (id: string) => void
  onAssetDrop: (id: string, track: string, time: number, snapThreshold: number) => void
}) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const depth = useRef(0)
  const mediaDrag = useRef<{ id: string; x: number; y: number; moved: boolean } | undefined>(undefined)
  const suppressClick = useRef(false)
  const [dragId, setDragId] = useState<string>()
  const [dragging, setDragging] = useState(false)
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<MediaKind | 'all'>('all')
  const query = search.trim().toLowerCase()
  const filtered = assets.filter((asset) => (kind === 'all' || asset.kind === kind) && asset.name.toLowerCase().includes(query))

  function enter(event: DragEvent) {
    if (!isFileDrag(event)) return
    event.preventDefault()
    depth.current += 1
    setDragging(true)
  }

  function leave() {
    depth.current = Math.max(0, depth.current - 1)
    if (!depth.current) setDragging(false)
  }

  function startAssetDrag(event: PointerEvent<HTMLElement>, id: string) {
    if (event.button !== 0 || drawer || (compact && event.pointerType === 'touch')) return
    suppressClick.current = false
    mediaDrag.current = { id, x: event.clientX, y: event.clientY, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveAssetDrag(event: PointerEvent<HTMLElement>) {
    const drag = mediaDrag.current
    if (!drag || drag.moved || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return
    drag.moved = true
    setDragId(drag.id)
  }

  function finishAssetDrag(event: PointerEvent<HTMLElement>) {
    const drag = mediaDrag.current
    mediaDrag.current = undefined
    setDragId(undefined)
    if (!drag?.moved) return
    suppressClick.current = true
    const lane = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-track-id]')
    const rate = Number(lane?.dataset.pixelsPerMs)
    if (!lane?.dataset.trackId || !(rate > 0)) return
    onAssetDrop(drag.id, lane.dataset.trackId, (event.clientX - lane.getBoundingClientRect().left) / rate,
      lane.dataset.snap === 'true' ? 9 / rate : 0)
  }

  return (
    <section
      className="pane media-library"
      aria-labelledby="library-title"
      onDragEnter={enter}
      onDragLeave={leave}
      onDragOver={(event) => {
        if (!isFileDrag(event)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
      }}
      onDrop={(event) => {
        if (!isFileDrag(event)) return
        event.preventDefault()
        depth.current = 0
        setDragging(false)
        onImport(Array.from(event.dataTransfer.files))
      }}
    >
      <div className="pane-heading">
        <h2 id="library-title" tabIndex={-1}>{t('media.heading')}</h2>
        <Button variant="contained" onClick={() => input.current?.click()}>{t('media.import')}</Button>
        <input
          ref={input}
          type="file"
          accept={acceptedFiles}
          multiple
          hidden
          onChange={(event) => {
            onImport(Array.from(event.currentTarget.files ?? []))
            event.currentTarget.value = ''
          }}
        />
      </div>
      {compact && <p className="media-touch-hint">{t('media.touchHint')}</p>}
      <div className="library-filters">
        <TextField
          size="small"
          placeholder={t('media.search')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          slotProps={{ htmlInput: { 'aria-label': t('media.search') } }}
        />
        <TextField
          select
          size="small"
          value={kind}
          onChange={(event) => setKind(event.target.value as MediaKind | 'all')}
          slotProps={{ select: { inputProps: { 'aria-label': t('media.filter') } } }}
        >
          <MenuItem value="all">{t('media.all')}</MenuItem>
          <MenuItem value="video">{t('media.video')}</MenuItem>
          <MenuItem value="image">{t('media.image')}</MenuItem>
          <MenuItem value="audio">{t('media.audio')}</MenuItem>
        </TextField>
      </div>
      {pending > 0 && (
        <div className="media-progress" role="status">
          <LinearProgress aria-label={t('media.importing')} />
          <span>{t('media.importingFiles', { count: pending })}</span>
        </div>
      )}
      {filtered.length > 0 ? (
        <ul className="asset-list">
          {filtered.map((asset) => (
            <li key={asset.id} className="asset-row">
              <ListItemButton
                component="button"
                data-asset-dragging={drawer ? undefined : dragId === asset.id}
                onPointerDown={(event) => startAssetDrag(event, asset.id)}
                onPointerMove={moveAssetDrag}
                onPointerUp={finishAssetDrag}
                onPointerCancel={() => {
                  mediaDrag.current = undefined
                  setDragId(undefined)
                }}
                selected={selectedId === asset.id}
                aria-pressed={selectedId === asset.id}
                onClick={() => {
                  if (!suppressClick.current) onSelect(asset.id)
                  suppressClick.current = false
                }}
              >
                <span className="asset-thumb">
                  {asset.thumbnailUrl
                    ? <img src={asset.thumbnailUrl} alt="" draggable={false} loading="lazy" decoding="async" />
                    : <AudiotrackOutlined fontSize="small" />}
                </span>
                <span className="asset-info">
                  <strong title={asset.name}>{asset.name}</strong>
                  <span>{t('media.' + asset.kind)} · {asset.format.toUpperCase()} · {formatSize(asset.size)}</span>
                  {(asset.duration !== undefined || asset.resolution) && (
                    <span>
                      {asset.duration !== undefined && formatTime(asset.duration)}
                      {asset.duration !== undefined && asset.resolution && ' · '}
                      {asset.resolution && asset.resolution.width + ' × ' + asset.resolution.height}
                    </span>
                  )}
                </span>
              </ListItemButton>
              <Tool label={t('media.add', { name: asset.name })} onClick={() => onAdd(asset.id)}><Add fontSize="small" /></Tool>
              <Tool label={t('media.remove', { name: asset.name })} onClick={() => onRemove(asset.id)}><DeleteOutlineOutlined fontSize="small" /></Tool>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <span className="empty-icon"><PermMediaOutlined /></span>
          <strong>{t(assets.length ? 'media.noMatches' : 'media.empty')}</strong>
          <span>{t(assets.length ? 'media.trySearch' : 'media.emptyHelp')}</span>
        </div>
      )}
      {dragging && (
        <Box className="media-drop" sx={{ bgcolor: 'background.paper', borderColor: 'primary.main', color: 'primary.main' }}>
          <UploadFileOutlined />
          <strong>{t('media.drop')}</strong>
        </Box>
      )}
    </section>
  )
}
