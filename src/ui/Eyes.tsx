/** One pixel eye, 8×8: dark rim, white, and the four things it can show. CSS picks one (`.eyes` in game.css). */
function Eye({ x, dizzy }: { x: number; dizzy: 1 | -1 }) {
  const ink = 'var(--ink)'
  return (
    <g transform={`translate(${x} 0)`}>
      <path fill={ink} d="M1 0h6v1h1v6h-1v1h-6v-1h-1v-6h1z" />
      <path fill="#fff" d="M2 1h4v1h1v4h-1v1h-4v-1h-1v-4h1z" />
      <g className="e-open">
        <path fill={ink} d="M2.5 2.5h3v3h-3z" />
        <path fill="#fff" d="M2.5 2.5h1v1h-1z" />
      </g>
      <g className="e-shut">
        <path fill="currentColor" d="M2 1h4v1h1v4h-1v1h-4v-1h-1v-4h1z" />
        <path fill={ink} d="M1 4h6v1h-6z" />
      </g>
      <path className="e-joy" fill={ink} d="M3 2h2v1h1v1h1v2h-1v-1h-1v-1h-2v1h-1v1h-1v-2h1v-1h1z" />
      <path className="e-wow" fill={ink} d={`M3 ${3 + dizzy}h2v2h-2z`} />
    </g>
  )
}

/**
 * Two eyes that sit on top of a letter or a word tile. They blink on their own; the tile's classes
 * `joy` and `wow` and its variables `--ex`, `--ey` (-1..1) make them laugh, get dizzy and look around.
 */
export function Eyes() {
  return (
    <svg className="eyes" viewBox="0 0 17 8" shapeRendering="crispEdges" aria-hidden="true">
      <Eye x={0} dizzy={-1} />
      <Eye x={9} dizzy={1} />
    </svg>
  )
}
