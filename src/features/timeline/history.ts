import { useReducer } from 'react'
import { emptyComposition, type Composition } from './composition.ts'

type History = { past: Composition[]; current: Composition; future: Composition[] }
type Action =
  | { type: 'reset'; composition: Composition }
  | { type: 'edit'; update: (composition: Composition) => Composition }
  | { type: 'remove-asset'; id: string }
  | { type: 'undo' | 'redo' }

export function historyReducer(history: History, action: Action): History {
  const { past, current, future } = history
  switch (action.type) {
    case 'reset': return { past: [], current: action.composition, future: [] }
    case 'remove-asset': {
      const clean = (composition: Composition) => ({
        ...composition, clips: composition.clips.filter((clip) => clip.kind === 'text' || clip.assetId !== action.id),
      })
      return { past: past.map(clean), current: clean(current), future: future.map(clean) }
    }
    case 'edit': {
      const next = action.update(current)
      return next === current ? history : { current: next, past: [...past.slice(-99), current], future: [] }
    }
    case 'undo': {
      const previous = past.at(-1)
      return previous ? { past: past.slice(0, -1), current: previous, future: [current, ...future] } : history
    }
    case 'redo': {
      const [next, ...rest] = future
      return next ? { past: [...past, current], current: next, future: rest } : history
    }
  }
}

export function useComposition() {
  return useReducer(historyReducer, undefined, () => ({ past: [], current: emptyComposition(), future: [] }))
}

