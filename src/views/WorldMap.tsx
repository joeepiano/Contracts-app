import { useState } from 'react'
import { RIGHT_LABELS, type Right } from '../lib/contracts'
import { countryName } from '../lib/countries'
import { DOTS, MAP_SIZE, SHAPES } from '../lib/worldMap'

/** Mouse and touch only. Wherever it is used, the same facts are also given in words beside it. */
export function WorldMap(props: {
  rights: Map<string, Right>
  selected?: string
  onSelect?: (code: string) => void
}) {
  const { rights, selected, onSelect } = props
  const [tip, setTip] = useState<{ code: string; x: number; y: number } | null>(null)

  const events = (code: string) =>
    code
      ? {
          onPointerMove: (e: React.PointerEvent<SVGElement>) => {
            const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect()
            setTip({ code, x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 })
          },
          onClick: () => onSelect?.(code),
        }
      : {}
  const look = (code: string) => `${rights.get(code) ?? 'none'}${selected && code === selected ? ' selected' : ''}`

  return (
    <div className="map" onPointerLeave={() => setTip(null)}>
      <svg viewBox={`0 0 ${MAP_SIZE.width} ${MAP_SIZE.height}`} className={onSelect && 'clickable'} aria-hidden="true">
        {SHAPES.map(([code, d], i) => <path key={i} d={d} className={look(code)} {...events(code)} />)}
        {DOTS.filter(([code]) => rights.has(code) || code === selected).map(([code, x, y]) => (
          <circle key={code} cx={x} cy={y} r={4} className={look(code)} {...events(code)} />
        ))}
      </svg>
      {tip && (
        <div className={`tip${tip.x > 60 ? ' left' : ''}`} style={{ left: `${tip.x}%`, top: `${tip.y}%` }} aria-hidden="true">
          <strong>{countryName(tip.code)}</strong>
          <span>{rights.has(tip.code) ? RIGHT_LABELS[rights.get(tip.code)!] : 'Not allowed'}</span>
        </div>
      )}
    </div>
  )
}

export function MapLegend({ shown }: { shown: Right[] }) {
  return (
    <ul className="legend">
      {shown.map((right) => <li key={right}><i className={right} />{RIGHT_LABELS[right]}</li>)}
      <li><i className="none" />Not allowed</li>
    </ul>
  )
}
