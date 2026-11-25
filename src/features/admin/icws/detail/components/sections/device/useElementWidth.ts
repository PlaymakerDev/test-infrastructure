"use client"
import { useEffect, useRef, useState } from 'react'

/** ความกว้างจริงของกล่อง (px) — แผนผังเลือกรูปแบบจัดวางตามที่ว่างของตัวเอง ไม่ใช่ขนาดจอ */
export const useElementWidth = <T extends HTMLElement>() => {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect.width ?? 0)
      setWidth((prev) => (prev === next ? prev : next))
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}
