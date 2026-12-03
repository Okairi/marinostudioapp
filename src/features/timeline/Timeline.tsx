import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Button, Checkbox, FormControlLabel, Menu, MenuItem } from '@mui/material'
import Add from '@mui/icons-material/Add'
import Remove from '@mui/icons-material/Remove'
import GraphicEq from '@mui/icons-material/GraphicEq'
import AudiotrackOutlined from '@mui/icons-material/AudiotrackOutlined'
import MovieOutlined from '@mui/icons-material/MovieOutlined'
import MoreHoriz from '@mui/icons-material/MoreHoriz'
import { Tool } from '../editor/Tool'
import { usePosition, type PlaybackClock } from '../preview/playbackClock'
import { formatTime } from '../media-library/formatMedia'
import type { MediaAsset } from '../media-library/importMedia'
import { durationOf, endOf, snapTime, type Clip, type Composition, type TrackKind } from './composition'

type TimelineProps = {
  composition: Composition
  assets: MediaAsset[]
  selected?: Clip
  clock: PlaybackClock
  showGrid: boolean
  compact: boolean
  onSelect: (id: string) => void
  onMove: (clip: Clip, trackId: string, start: number) => void
  onTrim: (clip: Clip, side: 'left' | 'right', time: number) => void
  onAddTrack: (kind: TrackKind) => void
  onMoveTrack: (id: string, direction: number) => void
  onRemoveTrack: (id: string) => void
  onAddText: () => void
  onSplit: (clip: Clip) => void
  onDuplicate: (clip: Clip) => void
  onDelete: (clip: Clip) => void
}

type Drag = { clip: Clip; mode: 'move' | 'left' | 'right'; x: number; y: number; offset: number }

function TimelineStatus({ clock, duration }: { clock: PlaybackClock; duration: number }) {
  const { time } = usePosition(clock)
  return <span className="timeline-status">{formatTime(time / 1000)} / {formatTime(duration / 1000)}</span>
}

function Playhead({ clock, rate }: { clock: PlaybackClock; rate: number }) {
  const { time } = usePosition(clock)
  return <div className="playhead" style={{ transform: 'translateX(' + time * rate + 'px)' }} aria-hidden="true" />
}

// Generated track names stay stable in saved compositions.
function localizedTrackName(name: string, t: TFunction) {
  switch (name) {
    case 'Titles': return t('timeline.titles')
    case 'Video overlay': return t('timeline.overlay')
    case 'Main video': return t('timeline.mainVideo')
    case 'Audio': return t('timeline.audio')
    case 'Visual': return t('timeline.visual')
  }
  const numbered = /^(Audio|Visual) (\d+)$/.exec(name)
  return numbered ? t(numbered[1] === 'Audio' ? 'timeline.numberedAudio' : 'timeline.numberedVisual',
    { number: Number(numbered[2]) }) : name
}

export function Timeline(props: TimelineProps) {
  const { t } = useTranslation()
  const { composition, assets, selected, clock, showGrid, compact } = props
  const [zoom, setZoom] = useState(1)
  const [snapping, setSnapping] = useState(true)
  const [drag, setDrag] = useState<Drag>()
  const gesture = useRef<Drag | undefined>(undefined)
  const [menu, setMenu] = useState<{ x: number; y: number; clip?: Clip; trackId?: string }>()
  const rate = 56 * zoom / 1000
  const duration = durationOf(composition)
  const horizon = Math.max(duration + 5000, 15000 / zoom)
  const baseStep = zoom >= 2 ? 1000 : zoom >= 1 ? 2000 : 5000
  const rulerStep = baseStep * Math.ceil(horizon / baseStep / 300)
  const points = (clipId?: string) => [0, clock.get().time, ...composition.clips.filter((clip) => clip.id !== clipId).flatMap((clip) => [clip.start, endOf(clip)])]
  const snap = (at: number, clipId?: string) => snapping ? snapTime(at, points(clipId), 9 / rate) : Math.max(0, Math.round(at))
  const seekAt = (event: Pick<PointerEvent<HTMLElement>, 'clientX' | 'currentTarget'>) =>
    clock.seek((event.clientX - event.currentTarget.getBoundingClientRect().left) / rate)

  function begin(event: PointerEvent<HTMLElement>, clip: Clip, mode: Drag['mode']) {
    if (event.button !== 0) return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    props.onSelect(clip.id)
    const next = { clip, mode, x: event.clientX, y: event.clientY, offset: 0 }
    gesture.current = next
    setDrag(next)
  }

  function finish(event: PointerEvent<HTMLElement>) {
    const current = gesture.current
    gesture.current = undefined
    setDrag(undefined)
    if (!current || Math.hypot(event.clientX - current.x, event.clientY - current.y) < 2) return
    const delta = (event.clientX - current.x) / rate
    if (current.mode === 'move') {
      const lane = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-track-id]')
      if (lane?.dataset.trackId) props.onMove(current.clip, lane.dataset.trackId, snap(current.clip.start + delta, current.clip.id))
    } else {
      const edge = current.mode === 'left' ? current.clip.start : endOf(current.clip)
      props.onTrim(current.clip, current.mode, snap(edge + delta, current.clip.id))
    }
  }

  return (
    <section className="pane timeline" aria-label={t('timeline.heading')}>
      <div className="pane-heading timeline-heading">
        <GraphicEq fontSize="small" /><h2>{t('timeline.heading')}</h2>
        <div className="timeline-actions">
          <Button onClick={() => props.onAddTrack('visual')}>{t('timeline.visualTrack')}</Button>
          <Button onClick={() => props.onAddTrack('audio')}>{t('timeline.audioTrack')}</Button>
          <Button onClick={props.onAddText}>{t('timeline.addText')}</Button>
          <Button disabled={!selected} onClick={() => selected && props.onSplit(selected)}>{t('timeline.split')}</Button>
          {compact && <Tool label={t('timeline.clipOptions')} disabled={!selected} onClick={(event) => {
            const { left, bottom } = event.currentTarget.getBoundingClientRect()
            if (selected) setMenu({ x: left, y: bottom, clip: selected })
          }}><MoreHoriz fontSize="small" /></Tool>}
        </div>
        <TimelineStatus clock={clock} duration={duration} />
      </div>
      <div className="timeline-scroll" tabIndex={0} aria-label={t('timeline.tracksAndRuler')}>
        <div className="timeline-grid editing-grid" data-grid={showGrid} style={{
          '--lane-width': Math.ceil(horizon * rate) + 'px', '--tick-spacing': rulerStep * rate / 5 + 'px',
        } as CSSProperties}>
          <div className="track-heading">{t('timeline.tracksHeading')}</div>
          <div className="ruler interactive-ruler" aria-label={t('timeline.ruler')} onPointerDown={(event) => {
            if (compact && event.pointerType === 'touch') return
            event.currentTarget.setPointerCapture(event.pointerId)
            seekAt(event)
          }} onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId) && (!compact || event.pointerType !== 'touch')) seekAt(event)
          }} onClick={compact ? seekAt : undefined}>
            {Array.from({ length: Math.ceil(horizon / rulerStep) }, (_, index) => (
              <span key={index} style={{ left: index * rulerStep * rate }}>{formatTime(index * rulerStep / 1000)}</span>
            ))}
          </div>
          {composition.tracks.map((track) => {
            const trackName = localizedTrackName(track.name, t)
            return (
              <div className="track" key={track.id}>
                <div className="track-label">
                  <span className="track-icon" data-color={track.kind === 'audio' ? 'audio' : 'video'}>
                    {track.kind === 'audio' ? <AudiotrackOutlined fontSize="inherit" /> : <MovieOutlined fontSize="inherit" />}
                  </span>
                  <span className="track-name" title={trackName}>{trackName}</span>
                  <Tool label={t('timeline.trackOptions', { name: trackName })} onClick={(event) => {
                    const bounds = event.currentTarget.getBoundingClientRect()
                    setMenu({ x: bounds.left, y: bounds.bottom, trackId: track.id })
                  }}><MoreHoriz fontSize="small" /></Tool>
                </div>
                <div className="track-lane" data-track-id={track.id} data-pixels-per-ms={rate} data-snap={snapping}
                  onPointerDown={(event) => {
                    if (event.target === event.currentTarget && event.button === 0 && (!compact || event.pointerType !== 'touch')) seekAt(event)
                  }}
                  onClick={compact ? (event) => { if (event.target === event.currentTarget) seekAt(event) } : undefined}
                >
                  {composition.clips.filter((clip) => clip.trackId === track.id).map((clip) => {
                    const name = clip.kind === 'text' ? clip.content || t('common.text') : assets.find((asset) => asset.id === clip.assetId)?.name ?? t('timeline.missingMedia')
                    const delta = drag?.clip.id === clip.id ? drag.offset : 0
                    const mode = drag?.clip.id === clip.id ? drag.mode : undefined
                    return (
                      <div key={clip.id} className="timeline-clip" data-kind={clip.kind} data-selected={selected?.id === clip.id}
                        style={{ left: Math.max(0, clip.start * rate + (mode !== 'right' ? delta : 0)), width: Math.max(12, clip.length * rate + (mode === 'right' ? delta : mode === 'left' ? -delta : 0)) }}
                        onPointerDown={(event) => begin(event, clip, 'move')}
                        onPointerMove={(event) => {
                          const active = gesture.current
                          if (active) setDrag({ ...active, offset: event.clientX - active.x })
                        }}
                        onPointerUp={finish}
                        onPointerCancel={() => { gesture.current = undefined; setDrag(undefined) }}
                        onContextMenu={(event) => {
                          event.preventDefault()
                          props.onSelect(clip.id)
                          setMenu({ x: event.clientX, y: event.clientY, clip })
                        }}
                      >
                        <button className="trim-handle" aria-label={t('timeline.trimStart', { name })} onPointerDown={(event) => begin(event, clip, 'left')}
                          onKeyDown={(event) => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') props.onTrim(clip, 'left', clip.start + (event.key === 'ArrowLeft' ? -100 : 100)) }} />
                        <button className="clip-name" title={name} aria-pressed={selected?.id === clip.id} onClick={() => props.onSelect(clip.id)}
                          onKeyDown={(event) => { if (event.key === 'ContextMenu' || event.shiftKey && event.key === 'F10') {
                            event.preventDefault()
                            const bounds = event.currentTarget.getBoundingClientRect()
                            setMenu({ x: bounds.left, y: bounds.bottom, clip })
                          } }}>{name}</button>
                        <button className="trim-handle" aria-label={t('timeline.trimEnd', { name })} onPointerDown={(event) => begin(event, clip, 'right')}
                          onKeyDown={(event) => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') props.onTrim(clip, 'right', endOf(clip) + (event.key === 'ArrowLeft' ? -100 : 100)) }} />
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
          <Playhead clock={clock} rate={rate} />
        </div>
      </div>
      <footer className="timeline-footer">
        <span>{t('timeline.trackCount', { count: composition.tracks.length })} · {t('timeline.clipCount', { count: composition.clips.length })}</span>
        <div className="timeline-controls">
          <FormControlLabel control={<Checkbox size="small" checked={snapping} onChange={(_, value) => setSnapping(value)} />} label={t('timeline.snap')} />
          <Tool disabled={zoom <= 0.25} label={t('timeline.zoomOut')} onClick={() => setZoom((value) => value / 2)}><Remove fontSize="small" /></Tool>
          <span>{zoom * 100}%</span>
          <Tool disabled={zoom >= 8} label={t('timeline.zoomIn')} onClick={() => setZoom((value) => value * 2)}><Add fontSize="small" /></Tool>
        </div>
      </footer>
      <Menu open={!!menu} onClose={() => setMenu(undefined)} anchorReference="anchorPosition" anchorPosition={menu ? { top: menu.y, left: menu.x } : undefined}>
        {menu?.clip ? [
          <MenuItem key="split" onClick={() => { if (menu.clip) props.onSplit(menu.clip); setMenu(undefined) }}>{t('timeline.splitAt')}</MenuItem>,
          ...(compact ? (['left', 'right'] as const).map((side) => (
            <MenuItem key={side} onClick={() => { if (menu.clip) props.onTrim(menu.clip, side, clock.get().time); setMenu(undefined) }}>
              {t(side === 'left' ? 'timeline.trimStartAt' : 'timeline.trimEndAt')}
            </MenuItem>
          )) : []),
          <MenuItem key="duplicate" onClick={() => { if (menu.clip) props.onDuplicate(menu.clip); setMenu(undefined) }}>{t('timeline.duplicate')}</MenuItem>,
          <MenuItem key="delete" onClick={() => { if (menu.clip) props.onDelete(menu.clip); setMenu(undefined) }}>{t('timeline.deleteClip')}</MenuItem>,
        ] : [
          <MenuItem key="up" disabled={composition.tracks[0]?.id === menu?.trackId} onClick={() => { if (menu?.trackId) props.onMoveTrack(menu.trackId, -1); setMenu(undefined) }}>{t('timeline.moveUp')}</MenuItem>,
          <MenuItem key="down" disabled={composition.tracks.at(-1)?.id === menu?.trackId} onClick={() => { if (menu?.trackId) props.onMoveTrack(menu.trackId, 1); setMenu(undefined) }}>{t('timeline.moveDown')}</MenuItem>,
          <MenuItem key="remove" onClick={() => { if (menu?.trackId) props.onRemoveTrack(menu.trackId); setMenu(undefined) }}>{t('timeline.deleteTrack')}</MenuItem>,
        ]}
      </Menu>
    </section>
  )
}
