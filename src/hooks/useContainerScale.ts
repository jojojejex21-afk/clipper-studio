import { useEffect, useRef, useState } from 'react'

/**
 * Scale factor = container width / 720. Export renders at 720 px base width,
 * so text sized with this factor looks identical in preview and export.
 */
export function useContainerScale<T extends HTMLElement>(base = 720) {
  const ref = useRef<T>(null)
  const [scale, setScale] = useState(0.5)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setScale((el.clientWidth || base) / base)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [base])

  return [ref, scale] as const
}
