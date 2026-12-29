// The twin's cheeks: a little pink spiral on each side, on the twin's own grid (eyes at y 42).

// Half-circles that grow each turn make a spiral, starting in the middle.
const SPIRAL = 'm0 0 a1.2 1.2 0 0 1 2.4 0 a2.4 2.4 0 0 1 -4.8 0 a3.6 3.6 0 0 1 7.2 0 a4.8 4.8 0 0 1 -9.6 0'

export function SpiralCheeks() {
  return (
    <g fill="none" stroke="#E59AAA" strokeWidth="1.4" strokeLinecap="round">
      <path d={`M-25 55 ${SPIRAL}`} />
      <path d={`M23 55 ${SPIRAL}`} />
    </g>
  )
}
