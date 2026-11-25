"use client"
import { createElement, useEffect, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { IconType } from 'react-icons'
import {
  TbVideo,
  TbDeviceDesktop,
  TbBuildingBridge,
  TbBuildingBridge2,
  TbCar,
  TbCarCrash,
  TbWalk,
  TbTrafficLights,
} from 'react-icons/tb'
import { FaRegLightbulb } from 'react-icons/fa6'
import IconTracking from '@/components/icon/IconTracking'
import IconLPR from '@/components/icon/IconLPR'
import type { SystemType } from '@/features/admin/dashboard/data/systems'
import { useMap } from './useMap'

/** Per-device-type icon — same glyphs as the top-menu trapezoid (Navbar.tsx),
 *  so on-map markers match the menu 1:1. Exported so HTML aggregate bubbles
 *  (RegionSummaryLayer) can render the exact same glyph as the pin layer. */
export const SYSTEM_ICONS: Record<SystemType, IconType> = {
  CCTV: TbVideo,
  VMS: TbDeviceDesktop,
  WIM: IconTracking,
  LPR: IconLPR,
  Lighting: FaRegLightbulb,
  BridgeLighting: TbBuildingBridge,
  Tunnel: TbBuildingBridge2,
  Counting: TbCar,
  CrossWalk: TbWalk,
  Analytic: TbCarCrash,
  Traffic: TbTrafficLights,
}

/** Render a react-icon to a white SVG image usable by a Mapbox symbol layer. */
function iconToImage(IconComp: IconType, size = 64): Promise<HTMLImageElement> {
  const svg = renderToStaticMarkup(
    createElement(IconComp, { size, color: '#ffffff', strokeWidth: 2.4 }),
  )
  const url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
  return new Promise((resolve, reject) => {
    const img = new Image(size, size)
    img.onload = () => resolve(img)
    img.onerror = (e) => reject(e)
    img.src = url
  })
}

/**
 * Registers `icon` on the current map (once) under `name` and returns that
 * name — or `undefined` until it's ready. Feed the result to `MarkerLayer`'s
 * `iconImage` so the symbol layer draws the glyph. Must be called inside a
 * `BaseMap` (MapContext). For a menu not (yet) in the dashboard's SYSTEMS —
 * ICWS — with a glyph of its own.
 */
export function useMapIcon(name: string, icon: IconType): string | undefined {
  const { map, isLoaded } = useMap()
  // The name that is registered — a new `name` isn't ready until it is.
  const [readyName, setReadyName] = useState<string | null>(null)

  useEffect(() => {
    if (!map || !isLoaded) return
    let cancelled = false
    const done = () => {
      if (!cancelled) setReadyName(name)
    }
    if (map.hasImage(name)) {
      // Registered already (another layer with this glyph, or a remount):
      // ready a microtask later — a setState in the effect body cascades.
      void Promise.resolve().then(done)
    } else {
      iconToImage(icon, 64)
        .then((img) => {
          if (cancelled) return
          if (!map.hasImage(name)) map.addImage(name, img, { pixelRatio: 2 })
          done()
        })
        .catch(() => {})
    }
    return () => {
      cancelled = true
    }
  }, [map, isLoaded, name, icon])

  return readyName === name ? name : undefined
}

/**
 * Registers the given device type's icon on the current map (once) and returns
 * the registered image name — or `undefined` until it's ready. Feed the result
 * to `MarkerLayer`'s `iconImage` so the symbol layer draws the menu glyph.
 * Must be called inside a `BaseMap` (MapContext).
 */
export function useDeviceIcon(type: SystemType): string | undefined {
  return useMapIcon(`device-icon-${type}`, SYSTEM_ICONS[type])
}
