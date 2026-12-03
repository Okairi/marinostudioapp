import { LocalizedError } from '../../app/localizedError'

export type MediaKind = 'video' | 'image' | 'audio'

export type MediaAsset = {
  id: string
  name: string
  kind: MediaKind
  format: string
  size: number
  file: Blob
  thumbnail?: Blob
  url: string
  thumbnailUrl?: string
  duration?: number
  resolution?: { width: number; height: number }
}

const formats = {
  mp4: 'video', webm: 'video',
  png: 'image', jpg: 'image', jpeg: 'image', webp: 'image',
  mp3: 'audio', wav: 'audio',
} as const satisfies Record<string, MediaKind>

export const acceptedFiles = Object.keys(formats).map((format) => '.' + format).join(',')

function waitForMediaEvent(media: HTMLMediaElement, event: string, signal: AbortSignal, start: () => void) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()

    function cleanup() {
      window.clearTimeout(timeout)
      media.removeEventListener(event, ready)
      media.removeEventListener('error', failed)
      signal.removeEventListener('abort', aborted)
    }

    function ready() { cleanup(); resolve() }
    function failed() { cleanup(); reject(new LocalizedError('errors.decodeMedia')) }
    function aborted() { cleanup(); reject(signal.reason) }

    const timeout = window.setTimeout(failed, 15000)
    media.addEventListener(event, ready)
    media.addEventListener('error', failed)
    signal.addEventListener('abort', aborted)
    start()
  })
}

async function imageResolution(url: string, signal: AbortSignal) {
  signal.throwIfAborted()
  const image = new Image()
  const abort = () => image.removeAttribute('src')
  signal.addEventListener('abort', abort)
  try {
    image.src = url
    await image.decode()
    return { width: image.naturalWidth, height: image.naturalHeight }
  } finally {
    signal.removeEventListener('abort', abort)
  }
}

async function videoThumbnail(video: HTMLVideoElement) {
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 320 / Math.max(video.videoWidth, video.videoHeight))
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new LocalizedError('errors.thumbnail')
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(
    (blob) => blob ? resolve(blob) : reject(new LocalizedError('errors.thumbnail')),
    'image/jpeg',
    0.8,
  ))
}

export function releaseAsset(asset: MediaAsset) {
  URL.revokeObjectURL(asset.url)
  if (asset.thumbnailUrl && asset.thumbnailUrl !== asset.url) URL.revokeObjectURL(asset.thumbnailUrl)
}

export async function importMedia(file: File, signal: AbortSignal): Promise<MediaAsset> {
  signal.throwIfAborted()
  const format = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (!file.name.includes('.') || !Object.hasOwn(formats, format)) {
    throw new LocalizedError('errors.unsupported')
  }
  if (!file.size) throw new LocalizedError('errors.emptyFile')

  const kind = formats[format as keyof typeof formats]
  const url = URL.createObjectURL(file)
  const asset: MediaAsset = { id: crypto.randomUUID(), name: file.name, kind, format, size: file.size, file, url }

  try {
    if (kind === 'image') {
      asset.resolution = await imageResolution(url, signal)
      asset.thumbnailUrl = url
    } else {
      const media = document.createElement(kind)
      try {
        media.preload = 'auto'
        await waitForMediaEvent(media, 'loadeddata', signal, () => { media.src = url })
        if (media.duration === Infinity) {
          // Some local WebM files omit duration until the browser seeks to the end.
          await waitForMediaEvent(media, 'seeked', signal, () => { media.currentTime = Number.MAX_SAFE_INTEGER })
          await waitForMediaEvent(media, 'seeked', signal, () => { media.currentTime = 0 })
        }
        if (!Number.isFinite(media.duration) || media.duration <= 0) {
          throw new LocalizedError('errors.duration')
        }
        asset.duration = media.duration
        if (media instanceof HTMLVideoElement) {
          if (!media.videoWidth || !media.videoHeight) throw new LocalizedError('errors.noVideo')
          asset.resolution = { width: media.videoWidth, height: media.videoHeight }
          const thumbnail = await videoThumbnail(media)
          signal.throwIfAborted()
          asset.thumbnail = thumbnail
          asset.thumbnailUrl = URL.createObjectURL(thumbnail)
        }
      } finally {
        media.removeAttribute('src')
        media.load()
      }
    }
    signal.throwIfAborted()
    return asset
  } catch (error) {
    releaseAsset(asset)
    throw error
  }
}


