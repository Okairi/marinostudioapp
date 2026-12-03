import type { MediaAsset, MediaKind } from '../media-library/importMedia'

export type Aspect = '16:9' | '9:16' | '1:1'
export type TrackKind = 'visual' | 'audio'
export type Track = { id: string; name: string; kind: TrackKind }

type Placement = { id: string; trackId: string; start: number; length: number }
export type MediaClip = Placement & {
  kind: MediaKind
  assetId: string
  offset: number
  speed: number
  volume: number
  muted: boolean
  brightness: number
  contrast: number
  saturation: number
}
export type TextClip = Placement & { kind: 'text'; content: string; size: number; color: string; x: number; y: number }
export type Clip = MediaClip | TextClip
export type Composition = { tracks: Track[]; clips: Clip[]; aspect: Aspect }

export const minimumClip = 100
export const frameRate = 30

export function emptyComposition(): Composition {
  return {
    aspect: '16:9',
    tracks: [
      { id: 'titles', name: 'Titles', kind: 'visual' },
      { id: 'overlay', name: 'Video overlay', kind: 'visual' },
      { id: 'video', name: 'Main video', kind: 'visual' },
      { id: 'audio', name: 'Audio', kind: 'audio' },
    ],
    clips: [],
  }
}

export function endOf(clip: Clip) { return clip.start + clip.length }
export function durationOf(composition: Composition) { return composition.clips.reduce((end, clip) => Math.max(end, endOf(clip)), 0) }
export function accepts(track: Track, kind: Clip['kind']) { return (track.kind === 'audio') === (kind === 'audio') }

export function mediaClip(asset: MediaAsset, trackId: string): MediaClip {
  return {
    id: crypto.randomUUID(), kind: asset.kind, assetId: asset.id, trackId, start: 0,
    length: asset.duration === undefined ? 5000 : Math.max(1, Math.floor(asset.duration * 1000)),
    offset: 0, speed: 1, volume: 1, muted: false, brightness: 1, contrast: 1, saturation: 1,
  }
}

export function textClip(trackId: string): TextClip {
  return {
    id: crypto.randomUUID(), kind: 'text', trackId, start: 0, length: 3000,
    content: 'Title', size: 8, color: '#ffffff', x: 50, y: 82,
  }
}

export function snapTime(time: number, points: number[], threshold: number) {
  const bounded = Math.max(0, Math.round(time))
  let nearest = bounded
  let distance = threshold
  for (const point of points) {
    const difference = Math.abs(point - bounded)
    if (difference < distance) {
      nearest = point
      distance = difference
    }
  }
  return nearest
}

function siblings(composition: Composition, clip: Clip) {
  return composition.clips
    .filter((other) => other.id !== clip.id && other.trackId === clip.trackId)
    .sort((a, b) => a.start - b.start)
}

export function placeClip(composition: Composition, clip: Clip, trackId: string, start: number): Composition {
  const track = composition.tracks.find((item) => item.id === trackId)
  if (!track || !accepts(track, clip.kind)) return composition
  const placed = { ...clip, trackId, start: Math.max(0, Math.round(start)) }
  for (const other of siblings(composition, placed)) {
    if (placed.start < endOf(other) && endOf(placed) > other.start) placed.start = endOf(other)
  }
  const original = composition.clips.find((item) => item.id === clip.id)
  if (original?.start === placed.start && original.trackId === trackId) return composition
  return { ...composition, clips: original
    ? composition.clips.map((item) => item.id === clip.id ? placed : item)
    : [...composition.clips, placed] }
}

export function replaceClip(composition: Composition, clip: Clip): Composition {
  return { ...composition, clips: composition.clips.map((item) => item.id === clip.id ? clip : item) }
}

export function trimClip(composition: Composition, clip: Clip, side: 'left' | 'right', time: number, sourceLength = Infinity) {
  const finiteMedia = clip.kind === 'video' || clip.kind === 'audio'
  const min = Math.min(minimumClip, clip.length)
  const others = siblings(composition, clip)
  if (side === 'left') {
    const previousEnd = others.filter((item) => endOf(item) <= clip.start).at(-1)
    const earliest = Math.max(previousEnd ? endOf(previousEnd) : 0, finiteMedia ? Math.ceil(clip.start - clip.offset / clip.speed) : 0)
    const start = Math.max(earliest, Math.min(Math.round(time), endOf(clip) - min))
    const next = { ...clip, start, length: endOf(clip) - start }
    if (finiteMedia && (next.kind === 'video' || next.kind === 'audio')) next.offset = clip.offset + (start - clip.start) * clip.speed
    return start === clip.start ? composition : replaceClip(composition, next)
  }
  const next = others.find((item) => item.start >= endOf(clip))
  const latest = Math.min(next?.start ?? Infinity, finiteMedia ? clip.start + Math.floor((sourceLength - clip.offset) / clip.speed) : Infinity)
  const end = Math.max(clip.start + min, Math.min(Math.round(time), latest))
  return end === endOf(clip) ? composition : replaceClip(composition, { ...clip, length: end - clip.start })
}

export function splitClip(composition: Composition, clip: Clip, time: number, id: string) {
  const at = Math.round(time)
  if (at - clip.start < minimumClip || endOf(clip) - at < minimumClip) return composition
  const right = { ...clip, id, start: at, length: endOf(clip) - at }
  if (right.kind === 'audio' || right.kind === 'video') right.offset += (at - clip.start) * right.speed
  return { ...composition, clips: [
    ...composition.clips.map((item) => item.id === clip.id ? { ...clip, length: at - clip.start } : item),
    right,
  ] }
}

export function changeSpeed(composition: Composition, clip: MediaClip, speed: number) {
  const next = siblings(composition, clip).find((item) => item.start >= endOf(clip))
  const length = Math.max(1, Math.min(Math.floor(clip.length * clip.speed / speed), (next?.start ?? Infinity) - clip.start))
  return replaceClip(composition, { ...clip, speed, length })
}

export function sourceTime(clip: MediaClip, time: number) { return (clip.offset + (time - clip.start) * clip.speed) / 1000 }

export function dimensions(aspect: Aspect, resolution: number) {
  if (aspect === '1:1') return [resolution, resolution] as const
  const long = Math.round(resolution * 16 / 18) * 2
  return aspect === '16:9' ? [long, resolution] as const : [resolution, long] as const
}

export function orderedClips(composition: Composition) {
  const trackOrder = new Map(composition.tracks.map((track, index) => [track.id, index]))
  return [...composition.clips].sort((a, b) => (trackOrder.get(b.trackId) ?? 0) - (trackOrder.get(a.trackId) ?? 0) || a.start - b.start)
}


