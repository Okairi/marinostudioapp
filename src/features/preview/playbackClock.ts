import { useEffect, useState, useSyncExternalStore } from 'react'

type Position = { time: number; playing: boolean }

function createClock() {
  let position: Position = { time: 0, playing: false }
  let duration = 0
  let request = 0
  let origin = 0
  const listeners = new Set<() => void>()

  function publish(next: Position) {
    position = next
    listeners.forEach((listener) => listener())
  }

  function pause() {
    cancelAnimationFrame(request)
    if (position.playing) publish({ ...position, playing: false })
  }

  function tick(now: number) {
    const next = Math.min(duration, now - origin)
    if (next >= duration) {
      publish({ time: duration, playing: false })
      return
    }
    if (next - position.time >= 25) publish({ time: next, playing: true })
    request = requestAnimationFrame(tick)
  }

  return {
    get: () => position,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    setDuration(next: number) {
      duration = next
      if (position.time >= duration) {
        pause()
        if (position.time !== duration) publish({ time: duration, playing: false })
      }
    },
    seek(time: number) {
      const next = Math.max(0, Math.min(duration, Math.round(time)))
      origin = performance.now() - next
      publish({ ...position, time: next })
    },
    toggle() {
      if (position.playing) pause()
      else if (duration > 0) {
        const time = position.time >= duration ? 0 : position.time
        origin = performance.now() - time
        publish({ time, playing: true })
        request = requestAnimationFrame(tick)
      }
    },
    pause,
  }
}

export type PlaybackClock = ReturnType<typeof createClock>

export function usePlaybackClock(duration: number) {
  const [clock] = useState(createClock)
  useEffect(() => { clock.setDuration(duration) }, [clock, duration])
  useEffect(() => clock.pause, [clock])
  return clock
}

export function usePosition(clock: PlaybackClock) {
  return useSyncExternalStore(clock.subscribe, clock.get)
}
