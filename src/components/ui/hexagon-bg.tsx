'use client'

import * as React from 'react'

import { cn } from '@beehivesud/beehive-utils'

type HexagonBackgroundProps = React.ComponentProps<'div'> & {
  children?: React.ReactNode
  hexagonProps?: React.ComponentProps<'div'>
  hexagonSize?: number
  hexagonMargin?: number
}

const RESIZE_DEBOUNCE_MS = 150

// Each dimension is read as a primitive, so useSyncExternalStore compares
// snapshots by value (Object.is) — no cached snapshot object and no shared
// module state. SSR and first paint see 0 until the client subscribes.
function subscribeToWindowResize(callback: () => void) {
  let debounceTimeout: ReturnType<typeof setTimeout> | undefined
  const handleResizeDebounced = () => {
    clearTimeout(debounceTimeout)
    debounceTimeout = setTimeout(callback, RESIZE_DEBOUNCE_MS)
  }
  window.addEventListener('resize', handleResizeDebounced)
  return () => {
    window.removeEventListener('resize', handleResizeDebounced)
    clearTimeout(debounceTimeout)
  }
}

const getWindowWidth = () => window.innerWidth
const getWindowHeight = () => window.innerHeight
const getServerSnapshot = () => 0

function HexagonBackground({
  className,
  children,
  hexagonProps,
  hexagonSize = 100,
  hexagonMargin = 3,
  ...props
}: HexagonBackgroundProps) {
  const hexagonWidth = hexagonSize
  const hexagonHeight = hexagonSize * 1.1
  const rowSpacing = hexagonSize * 0.8
  const baseMarginTop = -36 - 0.275 * (hexagonSize - 100)
  const computedMarginTop = baseMarginTop + hexagonMargin
  const oddRowMarginLeft = -(hexagonSize / 2)
  const evenRowMarginLeft = hexagonMargin / 2

  const width = React.useSyncExternalStore(
    subscribeToWindowResize,
    getWindowWidth,
    getServerSnapshot,
  )
  const height = React.useSyncExternalStore(
    subscribeToWindowResize,
    getWindowHeight,
    getServerSnapshot,
  )

  const rows = Math.ceil(height / rowSpacing)
  const columns = width === 0 ? 0 : Math.ceil(width / hexagonWidth) + 1

  return (
    <div
      data-slot="hexagon-background"
      className={cn(
        'relative size-full overflow-hidden dark:bg-neutral-900 bg-neutral-100',
        className,
      )}
      {...props}
    >
      <style>{`:root { --hexagon-margin: ${hexagonMargin}px; }`}</style>
      <div className="absolute top-0 left-0 size-full overflow-hidden">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div
            key={`row-${rowIndex}`}
            style={{
              marginTop: computedMarginTop,
              marginLeft: ((rowIndex + 1) % 2 === 0 ? evenRowMarginLeft : oddRowMarginLeft) - 10,
            }}
            className="inline-flex"
          >
            {Array.from({ length: columns }).map((_, colIndex) => (
              <div
                key={`hexagon-${rowIndex}-${colIndex}`}
                {...hexagonProps}
                style={{
                  width: hexagonWidth,
                  height: hexagonHeight,
                  marginLeft: hexagonMargin,
                  ...hexagonProps?.style,
                }}
                className={cn(
                  'relative',
                  '[clip-path:polygon(50%_0%,_100%_25%,_100%_75%,_50%_100%,_0%_75%,_0%_25%)]',
                  "before:content-[''] before:absolute before:top-0 before:left-0 before:w-full before:h-full dark:before:bg-neutral-950 before:bg-white before:opacity-100 before:transition-all before:duration-1000",
                  "after:content-[''] after:absolute after:inset-[var(--hexagon-margin)] dark:after:bg-neutral-950 after:bg-white",
                  'after:[clip-path:polygon(50%_0%,_100%_25%,_100%_75%,_50%_100%,_0%_75%,_0%_25%)]',
                  'hover:before:bg-neutral-200 dark:hover:before:bg-neutral-800 hover:before:opacity-100 hover:before:duration-0 dark:hover:after:bg-neutral-900 hover:after:bg-neutral-100 hover:after:opacity-100 hover:after:duration-0',
                  'transition-transform duration-900 origin-center',
                  'hover:scale-[1.05]',
                  hexagonProps?.className,
                )}
              />
            ))}
          </div>
        ))}
      </div>
      {children}
    </div>
  )
}

export { HexagonBackground, type HexagonBackgroundProps }
