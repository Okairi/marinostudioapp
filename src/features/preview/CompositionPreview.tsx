import { LocalizedError } from '../../app/localizedError'
import { useTranslation } from 'react-i18next'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Button, Slider } from '@mui/material'
import Fullscreen from '@mui/icons-material/Fullscreen'
import Pause from '@mui/icons-material/Pause'
import PlayArrow from '@mui/icons-material/PlayArrow'
import { Tool } from '../editor/Tool'
import { formatTime } from '../media-library/formatMedia'
import type { MediaAsset } from '../media-library/importMedia'
import { dimensions, durationOf, endOf, orderedClips, sourceTime, type Composition, type MediaClip, type TextClip } from '../timeline/composition'
import { usePosition, type PlaybackClock } from './playbackClock'
import { drawTitle } from './title'

function TitleLayer({ clip, width, height, onError }: { clip: TextClip; width: number; height: number; onError: (message: LocalizedError) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    try {
      if (ref.current) drawTitle(ref.current, clip, width, height)
    } catch (error) {
      onError(error instanceof LocalizedError ? error : new LocalizedError('errors.renderTitle', {}, { cause: error }))
    }
  }, [clip, width, height, onError])
  return <canvas ref={ref} className="composition-layer" aria-label={clip.content} />
}

function MediaLayer({ clip, asset, time, playing, onError }: {
  clip: MediaClip
  asset: MediaAsset
  time: number
  playing: boolean
  onError: (message: LocalizedError) => void
}) {
  const ref = useRef<HTMLMediaElement | null>(null)
  const warned = useRef(false)
  const error = useCallback(() => {
    if (warned.current) return
    warned.current = true
    onError(new LocalizedError('errors.previewMedia', { name: asset.name }))
  }, [asset.name, onError])

  const sync = useCallback(() => {
    const element = ref.current
    if (!element || element.readyState === 0) return
    const target = sourceTime(clip, time)
    element.playbackRate = clip.speed
    element.volume = clip.volume
    element.muted = clip.muted
    if (Math.abs(element.currentTime - target) > (playing ? 0.2 : 0.016)) element.currentTime = target
    if (!playing) element.pause()
    else if (element.paused && !element.ended) void element.play().catch((failure: unknown) => {
      if (ref.current === element && !(failure instanceof DOMException && failure.name === 'AbortError')) error()
    })
  }, [clip, time, playing, error])

  useEffect(sync, [sync])
  useEffect(() => {
    const element = ref.current
    return () => element?.pause()
  }, [])

  const filter = 'brightness(' + clip.brightness + ') contrast(' + clip.contrast + ') saturate(' + clip.saturation + ')'
  if (clip.kind === 'image') return <img className="composition-layer" src={asset.url} alt={asset.name} style={{ filter }} onError={error} />
  if (clip.kind === 'audio') return <audio src={asset.url} ref={(element) => { ref.current = element }} onLoadedData={sync} onError={error} />
  return <video className="composition-layer" src={asset.url} ref={(element) => { ref.current = element }}
    playsInline preload="auto" onLoadedData={sync} onError={error} style={{ filter }} />
}

export function CompositionPreview({ composition, assets, clock, onSource, sourceAvailable, onError }: {
  composition: Composition
  assets: MediaAsset[]
  clock: PlaybackClock
  onSource: () => void
  sourceAvailable: boolean
  onError: (message: LocalizedError) => void
}) {
  const { t } = useTranslation()
  const ref = useRef<HTMLElement>(null)
  const { time, playing } = usePosition(clock)
  const layers = useMemo(() => orderedClips(composition), [composition])
  const byId = useMemo(() => new Map(assets.map((asset) => [asset.id, asset])), [assets])
  const duration = durationOf(composition)
  const [width, height] = dimensions(composition.aspect, 480)
  const visibleTime = Math.min(time, Math.max(0, duration - 1))
  const active = layers.filter((clip) => clip.start <= visibleTime && endOf(clip) > visibleTime)

  async function fullscreen() {
    try {
      if (document.fullscreenElement === ref.current) await document.exitFullscreen()
      else await ref.current?.requestFullscreen()
    } catch {
      onError(new LocalizedError('errors.fullscreen'))
    }
  }

  return (
    <section ref={ref} className="pane preview" aria-label={t('preview.compositionPreview')}>
      <div className="pane-heading">
        <h2>{t('preview.heading')}</h2>
        <div className="composition-heading"><span className="aspect">{composition.aspect}</span>
          <Button disabled={!sourceAvailable} onClick={onSource}>{t('preview.source')}</Button>
        </div>
      </div>
      <div className="monitor">
        <div className="screen composition-screen" style={{
          aspectRatio: width + ' / ' + height,
          width: 'min(100%, calc(100cqh * ' + width + ' / ' + height + '))',
        }}>
          {!duration && <div className="empty"><strong>{t('preview.addMedia')}</strong></div>}
          {active.map((clip) => {
            if (clip.kind === 'text') return <TitleLayer key={clip.id} clip={clip} width={width} height={height} onError={onError} />
            const asset = byId.get(clip.assetId)
            return asset && <MediaLayer key={clip.id} clip={clip} asset={asset} time={visibleTime} playing={playing} onError={onError} />
          })}
        </div>
      </div>
      <div className="transport asset-transport">
        <div className="transport-buttons">
          <Tool disabled={!duration} label={t(playing ? 'preview.pauseComposition' : 'preview.playComposition')} onClick={clock.toggle}>
            {playing ? <Pause fontSize="small" /> : <PlayArrow fontSize="small" />}
          </Tool>
          <code>{formatTime(time / 1000)} <span>/ {formatTime(duration / 1000)}</span></code>
        </div>
        <Slider size="small" aria-label={t('preview.compositionPosition')} min={0} max={duration || 1} value={Math.min(time, duration)}
          disabled={!duration} onChange={(_, value) => clock.seek(Number(value))} getAriaValueText={(value) => formatTime(value / 1000)} />
        <Tool disabled={!document.fullscreenEnabled} label={t('preview.fullscreen')} onClick={() => { void fullscreen() }}><Fullscreen fontSize="small" /></Tool>
      </div>
    </section>
  )
}
