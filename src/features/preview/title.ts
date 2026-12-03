import { LocalizedError } from '../../app/localizedError'
import type { TextClip } from '../timeline/composition'

export function drawTitle(canvas: HTMLCanvasElement, clip: TextClip, width: number, height: number) {
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new LocalizedError('errors.canvas')
  const size = height * clip.size / 100
  context.font = '600 ' + size + 'px system-ui, sans-serif'
  context.textBaseline = 'middle'
  context.textAlign = 'center'
  context.fillStyle = clip.color
  const lines = clip.content.split('\n')
  lines.forEach((line, index) => {
    context.fillText(line, width * clip.x / 100, height * clip.y / 100 + (index - (lines.length - 1) / 2) * size * 1.2, width)
  })
}
