import { LocalizedError } from '../../app/localizedError'
import { useTranslation } from 'react-i18next'
import { useCallback, useRef, useState, type SyntheticEvent } from 'react'
import { Button, Slider } from '@mui/material'
import AudiotrackOutlined from '@mui/icons-material/AudiotrackOutlined'
import Fullscreen from '@mui/icons-material/Fullscreen'
import Pause from '@mui/icons-material/Pause'
import PlayArrow from '@mui/icons-material/PlayArrow'
import VideoSettingsOutlined from '@mui/icons-material/VideoSettingsOutlined'
import VolumeOffOutlined from '@mui/icons-material/VolumeOffOutlined'
import VolumeUpOutlined from '@mui/icons-material/VolumeUpOutlined'
import { Tool } from '../editor/Tool'
import { formatTime } from '../media-library/formatMedia'
import type { MediaAsset } from '../media-library/importMedia'

export function Preview({ asset, onError, onComposition }: { asset?: MediaAsset; onError: (message: LocalizedError) => void; onComposition: () => void }) {
  const { t } = useTranslation()
  const panel = useRef<HTMLElement>(null)
  const media = useRef<HTMLMediaElement | null>(null)
  const attachMedia = useCallback((element: HTMLMediaElement | null) => {
    media.current = element
    return () => {
      element?.pause()
      media.current = null
    }
  }, [])
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const duration = asset?.duration ?? 0

  function handleLoadError() {
    setReady(false)
    setPlaying(false)
    setFailed(true)
    onError(new LocalizedError('errors.previewLoad', { name: asset?.name ?? new LocalizedError('media.heading') }))
  }

  async function togglePlayback() {
    const element = media.current
    if (!element) return
    if (!element.paused) {
      element.pause()
      return
    }
    try {
      await element.play()
    } catch (error) {
      if (media.current === element && !(error instanceof DOMException && error.name === 'AbortError')) {
        onError(new LocalizedError('errors.previewPlayback', { name: asset?.name ?? new LocalizedError('media.heading') }))
      }
    }
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === panel.current) await document.exitFullscreen()
      else await panel.current?.requestFullscreen()
    } catch {
      onError(new LocalizedError('errors.fullscreen'))
    }
  }

  function updateVolume(event: SyntheticEvent<HTMLMediaElement>) {
    setVolume(event.currentTarget.volume)
    setMuted(event.currentTarget.muted)
  }

  const mediaProps = {
    src: asset?.url,
    preload: 'auto',
    onLoadedData: () => setReady(true),
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onTimeUpdate: (event: SyntheticEvent<HTMLMediaElement>) => setCurrentTime(event.currentTarget.currentTime),
    onVolumeChange: updateVolume,
    onError: handleLoadError,
  }

  return (
    <section ref={panel} className="pane preview" aria-labelledby="preview-title">
      <div className="pane-heading">
        <h2 id="preview-title">{t('preview.heading')}</h2>
        <div className="composition-heading">{asset && <span className="preview-name" title={asset.name}>{asset.name}</span>}<Button onClick={onComposition}>{t('preview.composition')}</Button></div>
      </div>
      <div className="monitor">
        <div className="screen">
          {!failed && asset?.kind === 'video' && (
            <video {...mediaProps} ref={attachMedia} playsInline aria-label={asset.name} />
          )}
          {!failed && asset?.kind === 'image' && <img src={asset.url} alt={asset.name} onError={handleLoadError} />}
          {!failed && asset?.kind === 'audio' && (
            <>
              <audio {...mediaProps} ref={attachMedia} aria-label={asset.name} />
              <div className="empty"><AudiotrackOutlined /><strong>{asset.name}</strong></div>
            </>
          )}
          {(!asset || failed) && (
            <>
              <div className="screen-frame" aria-hidden="true" />
              <div className="empty">
                <VideoSettingsOutlined />
                <strong>{t(failed ? 'preview.unavailable' : 'preview.empty')}</strong>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="transport asset-transport">
        <div className="transport-buttons">
          <Tool disabled={!ready} label={t(playing ? 'preview.pause' : 'preview.play')} onClick={togglePlayback}>
            {playing ? <Pause fontSize="small" /> : <PlayArrow fontSize="small" />}
          </Tool>
          <code>{formatTime(currentTime)} <span>/ {formatTime(duration)}</span></code>
        </div>
        <Slider
          size="small"
          aria-label={t('preview.position')}
          getAriaValueText={formatTime}
          disabled={!ready}
          max={duration || 1}
          step={0.01}
          value={Math.min(currentTime, duration)}
          onChange={(_, value) => {
            if (!media.current) return
            media.current.currentTime = Number(value)
            setCurrentTime(Number(value))
          }}
        />
        <div className="transport-buttons">
          <Tool disabled={!ready} label={t(muted ? 'preview.unmute' : 'preview.mute')} onClick={() => {
            if (media.current) media.current.muted = !media.current.muted
          }}>
            {muted ? <VolumeOffOutlined fontSize="small" /> : <VolumeUpOutlined fontSize="small" />}
          </Tool>
          <Slider size="small" aria-label={t('preview.volume')} disabled={!ready} max={1} step={0.01} value={volume} onChange={(_, value) => {
            if (media.current) media.current.volume = Number(value)
          }} />
          <Tool disabled={!asset || failed || !document.fullscreenEnabled} label={t('preview.fullscreen')} onClick={toggleFullscreen}>
            <Fullscreen fontSize="small" />
          </Tool>
        </div>
      </div>
    </section>
  )
}
