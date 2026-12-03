import { LocalizedError } from '../../app/localizedError'
import { FFmpeg } from '@ffmpeg/ffmpeg'
import corePath from '@ffmpeg/core?url'
import wasmPath from '@ffmpeg/core/wasm?url'
import type { MediaAsset } from '../media-library/importMedia'
import { drawTitle } from '../preview/title'
import { dimensions, durationOf, endOf, frameRate, orderedClips, type Composition, type TextClip } from '../timeline/composition'

export type ExportSettings = { format: 'mp4' | 'webm'; resolution: 480 | 720 | 1080; name: string }

function seconds(ms: number) { return (ms / 1000).toFixed(6) }

async function titleBytes(clip: TextClip, width: number, height: number) {
  const canvas = document.createElement('canvas')
  drawTitle(canvas, clip, width, height)
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
    (value) => value ? resolve(value) : reject(new LocalizedError('errors.renderTitle')),
    'image/png',
  ))
  return new Uint8Array(await blob.arrayBuffer())
}

export async function exportComposition(composition: Composition, assets: MediaAsset[], settings: ExportSettings,
  signal: AbortSignal, progress: (value: number, phase: string) => void) {
  const total = durationOf(composition)
  if (!total) throw new LocalizedError('errors.exportEmpty')
  signal.throwIfAborted()
  const ffmpeg = new FFmpeg()
  const terminate = () => ffmpeg.terminate()
  signal.addEventListener('abort', terminate)
  let phase = 'export.loadingEngine'
  const log: string[] = []
  ffmpeg.on('log', ({ message }) => {
    if (typeof message === 'string' && !message.startsWith('frame=')) {
      log.push(message)
      if (log.length > 12) log.shift()
    }
  })
  ffmpeg.on('progress', ({ time }) => progress(15 + Math.min(84, Math.max(0, time / (total * 1000) * 84)), 'export.encoding'))

  try {
    progress(2, 'export.loadingEngine')
    await ffmpeg.load({
      coreURL: new URL(corePath, location.href).href,
      wasmURL: new URL(wasmPath, location.href).href,
    })
    signal.throwIfAborted()
    phase = 'export.preparingMedia'
    progress(6, phase)
    const [width, height] = dimensions(composition.aspect, settings.resolution)
    const args: string[] = []
    const filters: string[] = ['color=c=black:s=' + width + 'x' + height + ':r=' + frameRate + ':d=' + seconds(total) + '[base]']
    const sources = new Map<string, { input: number; hasAudio: boolean }>()
    const available = new Map(assets.map((asset) => [asset.id, asset]))
    const audio: string[] = []
    let inputCount = 0
    let output = 'base'
    const layers = orderedClips(composition)

    for (const [index, clip] of layers.entries()) {
      signal.throwIfAborted()
      let input: number
      let hasAudio = false
      if (clip.kind === 'text') {
        const filename = 'title-' + index + '.png'
        const bytes = await titleBytes(clip, width, height)
        signal.throwIfAborted()
        await ffmpeg.writeFile(filename, bytes)
        input = inputCount++
        args.push('-i', filename)
      } else {
        const asset = available.get(clip.assetId)
        if (!asset) throw new LocalizedError('errors.exportMissingMedia')
        let source = sources.get(asset.id)
        if (!source) {
          const filename = 'media-' + inputCount + '.' + asset.format
          const bytes = new Uint8Array(await asset.file.arrayBuffer())
          signal.throwIfAborted()
          await ffmpeg.writeFile(filename, bytes)
          source = { input: inputCount++, hasAudio: clip.kind === 'audio' }
          if (clip.kind === 'video' && layers.some((layer) => layer.kind === 'video' && layer.assetId === asset.id && !layer.muted && layer.volume > 0)) {
            let hasVideo = false
            let detectedAudio = false
            const inspect = ({ message }: { message: string }) => {
              if (typeof message !== 'string') return
              if (/^\s*Stream #0:\d+.*\bVideo:/.test(message)) hasVideo = true
              if (/^\s*Stream #0:\d+.*\bAudio:/.test(message)) detectedAudio = true
            }
            ffmpeg.on('log', inspect)
            try {
              // Listing an input without an output reads stream headers only.
              phase = 'export.readingStreams'
              await ffmpeg.exec(['-hide_banner', '-i', filename])
              if (!hasVideo) throw new LocalizedError('errors.exportInspect', { name: asset.name })
              source.hasAudio = detectedAudio
            } finally {
              ffmpeg.off('log', inspect)
            }
          }
          sources.set(asset.id, source)
          args.push('-i', filename)
        }
        input = source.input
        hasAudio = source.hasAudio
      }

      if (clip.kind !== 'audio') {
        const label = 'layer' + index
        const next = 'video' + index
        const timing = clip.kind === 'video'
          ? 'trim=start=' + seconds(clip.offset) + ':duration=' + seconds(clip.length * clip.speed) + ',setpts=(PTS-STARTPTS)/' + clip.speed
          : 'loop=loop=-1:size=1:start=0,trim=duration=' + seconds(clip.length) + ',setpts=N/(' + frameRate + '*TB)'
        const color = clip.kind === 'text' ? '' : [
          'eq=brightness=' + ((clip.brightness - 1) * 0.5).toFixed(3),
          ':contrast=' + Math.max(0.001, clip.contrast),
          ':saturation=' + clip.saturation,
        ].join('') + ','
        const size = clip.kind === 'text' ? '' : 'scale=' + width + ':' + height + ':force_original_aspect_ratio=decrease,'
        // RGB preserves the alpha channel on PNG overlays and title cards.
        const format = clip.kind === 'video' ? 'yuv420p' : 'rgba'

        const imageFilter = clip.kind === 'image' && (clip.brightness !== 1 || clip.contrast !== 1 || clip.saturation !== 1)
          ? imageAdjustment(clip.brightness, clip.contrast, clip.saturation) + ',' : ''
        const visualEffect = clip.kind === 'image' ? imageFilter : color
        filters.push('[' + input + ':v:0]' + timing + ',' + size + 'setsar=1,' + visualEffect + 'format=' + format +
          ',setpts=PTS-STARTPTS+' + seconds(clip.start) + '/TB[' + label + ']')
        filters.push('[' + output + '][' + label + ']overlay=x=(W-w)/2:y=(H-h)/2:enable=\'gte(t,' +
          seconds(clip.start) + ')*lt(t,' + seconds(endOf(clip)) + ')\'[' + next + ']')
        output = next
      }
      if ((clip.kind === 'video' || clip.kind === 'audio') && hasAudio && !clip.muted && clip.volume > 0) {
        const label = 'audio' + index
        filters.push('[' + input + ':a:0]atrim=start=' + seconds(clip.offset) + ':duration=' + seconds(clip.length * clip.speed) +
          ',asetpts=PTS-STARTPTS,atempo=' + clip.speed + ',aresample=48000,volume=' + clip.volume +
          ',adelay=' + clip.start + ':all=1[' + label + ']')
        audio.push('[' + label + ']')
      }
    }

    if (audio.length) filters.push(audio.join('') + 'amix=inputs=' + audio.length + ':normalize=0:dropout_transition=0,apad[mix]')
    const filename = 'render.' + settings.format
    const codec = settings.format === 'mp4'
      ? ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-movflags', '+faststart']
      : ['-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-crf', '12', '-b:v', '1800k', '-auto-alt-ref', '0']
    phase = 'export.encoding'
    progress(15, phase)
    const result = await ffmpeg.exec([
      ...args, '-filter_complex_threads', '1', '-filter_complex', filters.join(';'),
      '-map', '[' + output + ']', ...(audio.length ? ['-map', '[mix]', '-c:a', settings.format === 'mp4' ? 'aac' : 'libopus'] : []),
      '-t', seconds(total), '-r', String(frameRate), '-pix_fmt', 'yuv420p', ...codec, '-threads', '1', filename,
    ])
    if (result !== 0) throw new LocalizedError('errors.exportEncoder', { code: result })
    const bytes = await ffmpeg.readFile(filename)
    if (typeof bytes === 'string' || bytes.length === 0) throw new LocalizedError('errors.exportEmptyFile')
    progress(100, 'export.complete')
    return new Blob([bytes.slice().buffer], { type: 'video/' + settings.format })
  } catch (error) {
    signal.throwIfAborted()
    throw new LocalizedError('errors.exportFailed', {
      phase: new LocalizedError(phase),
      reason: error instanceof LocalizedError ? error : new LocalizedError('errors.exportUnexpected'),
      diagnostics: log.length ? ' ' + log.join(' ').slice(-700) : '',
    }, { cause: error })
  } finally {
    signal.removeEventListener('abort', terminate)
    terminate()
  }
}

function imageAdjustment(brightness: number, contrast: number, saturation: number) {
  // CSS saturation coefficients applied as an RGB matrix without changing alpha.
  const lum = [0.213, 0.715, 0.072]
  const channels = ['r', 'g', 'b']
  const matrix = channels.flatMap((out, row) => channels.map((input, column) =>
    out + input + '=' + (lum[column] * (1 - saturation) + (row === column ? saturation : 0)).toFixed(4)))
  const formula = 'clip((val*' + brightness + '-127.5)*' + contrast + '+127.5,0,255)'
  return 'format=rgba,lutrgb=r=\'' + formula + '\':g=\'' + formula + '\':b=\'' + formula + '\',colorchannelmixer=' + matrix.join(':')
}







