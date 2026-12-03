import assert from 'node:assert/strict'
import test from 'node:test'
import { changeSpeed, emptyComposition, placeClip, snapTime, splitClip, trimClip } from '../src/features/timeline/composition.ts'
import { historyReducer } from '../src/features/timeline/history.ts'

const video = {
  id: 'first', kind: 'video', assetId: 'asset', trackId: 'video', start: 0, length: 2000,
  offset: 0, speed: 1, volume: 1, muted: false, brightness: 1, contrast: 1, saturation: 1,
}
const fixture = () => ({ ...emptyComposition(), clips: [video] })

test('places, moves, and stops clips from overlapping or entering incompatible tracks', () => {
  const initial = fixture()
  const second = { ...video, id: 'second' }
  const withSecond = placeClip(initial, second, 'video', 500)
  assert.equal(withSecond.clips[1].start, 2000)
  assert.equal(placeClip(withSecond, video, 'audio', 0), withSecond)
  assert.equal(placeClip(withSecond, video, 'overlay', 500).clips[0].start, 500)
  assert.deepEqual(initial.clips, [video])
})

test('left trimming advances source time and right trimming respects source and neighbor', () => {
  const initial = fixture()
  const left = trimClip(initial, video, 'left', 500, 2500)
  assert.deepEqual([left.clips[0].start, left.clips[0].length, left.clips[0].offset], [500, 1500, 500])
  assert.equal(trimClip(initial, video, 'right', 3000, 2500).clips[0].length, 2500)
  const crowded = placeClip(initial, { ...video, id: 'second' }, 'video', 2200)
  assert.equal(trimClip(crowded, video, 'right', 3000, 3500).clips[0].length, 2200)
})

test('splits to adjacent clips while preserving the original at nonunit speed', () => {
  const clip = { ...video, offset: 360, speed: 2 }
  const initial = { ...fixture(), clips: [clip] }
  const next = splitClip(initial, clip, 920, 'right')
  assert.deepEqual(next.clips.map(({ start, length, offset }) => [start, length, offset]), [[0, 920, 360], [920, 1080, 2200]])
  assert.equal(splitClip(initial, clip, 10, 'ignored'), initial)
  assert.equal(changeSpeed(fixture(), video, 2).clips[0].length, 1000)
})

test('snaps to the closest point within the zoom threshold', () => {
  assert.equal(snapTime(1008, [1000, 1012], 10), 1012)
  assert.equal(snapTime(1008, [0, 1100], 10), 1008)
  assert.equal(snapTime(-10, [], 10), 0)
})

test('undo, redo and a new branch are deterministic', () => {
  const current = fixture()
  let history = { past: [], current, future: [] }
  history = historyReducer(history, { type: 'edit', update: (state) => ({ ...state, clips: [] }) })
  assert.equal(history.current.clips.length, 0)
  history = historyReducer(history, { type: 'undo' })
  assert.equal(history.current, current)
  history = historyReducer(history, { type: 'redo' })
  assert.equal(history.current.clips.length, 0)
  history = historyReducer(history, { type: 'undo' })
  history = historyReducer(history, { type: 'edit', update: (state) => ({ ...state, aspect: '1:1' }) })
  assert.equal(history.future.length, 0)
  assert.equal(history.current.aspect, '1:1')
})
