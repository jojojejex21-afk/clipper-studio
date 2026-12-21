import { useCallback, useRef, useState } from 'react'

/** Simple undo/redo stack for timeline snapshots */
export function useHistory<T>(initial: T | null) {
  const [present, setPresent] = useState<T | null>(initial)
  const past = useRef<T[]>([])
  const future = useRef<T[]>([])

  const set = useCallback((next: T | ((prev: T | null) => T), pushHistory = true) => {
    setPresent((prev) => {
      const value = typeof next === 'function' ? (next as (p: T | null) => T)(prev) : next
      if (pushHistory && prev) {
        past.current = [...past.current.slice(-49), prev]
        future.current = []
      }
      return value
    })
  }, [])

  const undo = useCallback(() => {
    setPresent((prev) => {
      if (!prev || past.current.length === 0) return prev
      const p = past.current[past.current.length - 1]
      past.current = past.current.slice(0, -1)
      future.current = [prev, ...future.current]
      return p
    })
  }, [])

  const redo = useCallback(() => {
    setPresent((prev) => {
      if (future.current.length === 0) return prev
      const n = future.current[0]
      future.current = future.current.slice(1)
      if (prev) past.current = [...past.current, prev]
      return n
    })
  }, [])

  const reset = useCallback((value: T) => {
    past.current = []
    future.current = []
    setPresent(value)
  }, [])

  return {
    state: present,
    set,
    undo,
    redo,
    reset,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
  }
}
