import { LocalizedError } from '../../app/localizedError'
import { importMedia, releaseAsset } from '../media-library/importMedia'
import { emptyComposition, mediaClip, textClip } from '../timeline/composition'

async function card(name: string, sky: string, sun: string, ridge: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 360
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new LocalizedError('errors.demoGraphics')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 640, 360)
  ctx.fillStyle = sun
  ctx.beginPath()
  ctx.arc(448, 115, 51, 0, 2 * Math.PI)
  ctx.fill()
  ctx.fillStyle = ridge
  ctx.beginPath()
  ctx.moveTo(0, 255)
  ctx.lineTo(145, 130)
  ctx.lineTo(278, 235)
  ctx.lineTo(402, 177)
  ctx.lineTo(640, 294)
  ctx.lineTo(640, 360)
  ctx.lineTo(0, 360)
  ctx.fill()
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((image) => image ? resolve(image) : reject(new LocalizedError('errors.demoEncoding')), 'image/png'))
  return new File([blob], name, { type: 'image/png' })
}

function soundtrack() {
  const rate = 8000
  const length = rate * 6
  const bytes = new ArrayBuffer(44 + length * 2)
  const view = new DataView(bytes)
  const tag = (index: number, text: string) => Array.from(text).forEach((letter, offset) => view.setUint8(index + offset, letter.charCodeAt(0)))
  tag(0, 'RIFF')
  view.setUint32(4, bytes.byteLength - 8, true)
  tag(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  tag(36, 'data')
  view.setUint32(40, length * 2, true)
  for (let i = 0; i < length; i++) {
    const time = i / rate
    const note = [220, 277, 330, 440][Math.floor(time * 2) % 4]
    const envelope = Math.sin(Math.PI * (time * 2 % 1)) ** 2
    view.setInt16(44 + i * 2, Math.round(Math.sin(2 * Math.PI * note * time) * envelope * 2300), true)
  }
  return new File([bytes], 'Evening tones.wav', { type: 'audio/wav' })
}

export async function createDemo(signal: AbortSignal) {
  const firstFile = await card('Dusk.png', '#27405b', '#fdb982', '#292747')
  const secondFile = await card('Nightfall.png', '#211b3b', '#b5a5ef', '#35336b')
  const assets: Awaited<ReturnType<typeof importMedia>>[] = []
  try {
    for (const file of [firstFile, secondFile, soundtrack()]) assets.push(await importMedia(file, signal))
    const [first, second, audio] = assets
    const composition = emptyComposition()
    composition.clips = [
      { ...mediaClip(first, 'video'), length: 3000 },
      { ...mediaClip(second, 'video'), start: 3000, length: 3000 },
      { ...textClip('titles'), content: 'After the light', y: 76, length: 6000 },
      { ...mediaClip(audio, 'audio'), volume: 0.65 },
    ]
    return { assets, composition }
  } catch (error) {
    assets.forEach(releaseAsset)
    throw error
  }
}
