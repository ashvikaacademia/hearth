// Hearth's "twin": a small white mound with scribbly eyes, holding something.
// An original character, shown in empty spots with a short caption.

import { SpiralCheeks } from './SpiralCheeks.tsx'

type TwinItem = 'cookie' | 'coin' | 'sponge' | 'checklist' | 'mug'

interface TwinProps {
  holding: TwinItem
  caption: string
  size?: number // width in pixels; 60 in the app, bigger on the sign-in page
  animated?: boolean // gently bobs and blinks (stays still if the device asks for less motion)
}

// What the twin holds, drawn around its tummy (about x 0, y 92).
function HeldItem({ item }: { item: TwinItem }) {
  if (item === 'mug') {
    return (
      <g>
        {/* A desk mug with a handle and a little steam. */}
        <path d="M-13 82 H11 V100 Q11 106 5 106 H-7 Q-13 106 -13 100 Z" fill="#C17F58" stroke="#7d4f2a" strokeWidth="1.2" />
        <path d="M11 86 Q19 86 19 93 Q19 100 11 100" fill="none" stroke="#7d4f2a" strokeWidth="2" />
        <path d="M-13 86 H11" stroke="#EEDAC5" strokeWidth="2" />
        <path d="M-5 78 Q-8 73 -5 68 M3 78 Q0 73 3 68" fill="none" stroke="#A99A79" strokeWidth="1.3" strokeLinecap="round" />
      </g>
    )
  }
  if (item === 'cookie') {
    return (
      <g>
        <circle cx="0" cy="92" r="15" fill="#B97A45" stroke="#7d4f2a" strokeWidth="1.2" />
        <path d="M10 81 A15 15 0 0 1 15 91 L8 89 Z" fill="#FFFFFF" />
        <circle cx="-5" cy="88" r="2" fill="#4a2c16" />
        <circle cx="4" cy="96" r="2" fill="#4a2c16" />
        <circle cx="-6" cy="98" r="1.6" fill="#4a2c16" />
        <circle cx="6" cy="86" r="1.4" fill="#4a2c16" />
      </g>
    )
  }
  if (item === 'coin') {
    return (
      <g>
        <circle cx="0" cy="92" r="15" fill="#D8B968" stroke="#BC9640" strokeWidth="1.6" />
        <circle cx="0" cy="92" r="10" fill="none" stroke="#BC9640" strokeWidth="1" />
        <path d="M2 85 C-4 84 -5 90 0 91 C5 92 4 99 -2 98 M0 82 V101" fill="none" stroke="#7a5f22" strokeWidth="1.6" />
      </g>
    )
  }
  if (item === 'sponge') {
    return (
      <g>
        <rect x="-16" y="82" width="32" height="20" rx="4" fill="#E9D26A" stroke="#BC9640" strokeWidth="1.2" />
        <rect x="-16" y="82" width="32" height="7" rx="3" fill="#7E9269" />
        <circle cx="20" cy="78" r="4" fill="none" stroke="#9BB2C2" strokeWidth="1.2" />
        <circle cx="26" cy="70" r="2.6" fill="none" stroke="#9BB2C2" strokeWidth="1" />
      </g>
    )
  }
  return (
    <g>
      <rect x="-14" y="78" width="28" height="32" rx="3" fill="#FBF7EE" stroke="#48402F" strokeWidth="1.2" />
      <path d="M-9 88 L-6 91 L-1 85 M-9 100 L-6 103 L-1 97" fill="none" stroke="#7E9269" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2 88 H9 M2 100 H9" stroke="#A99A79" strokeWidth="1.4" />
    </g>
  )
}

export function Twin({ holding, caption, size = 60, animated = false }: TwinProps) {
  return (
    <figure className={animated ? 'twin twin-animated' : 'twin'}>
      <svg viewBox="-62 0 124 140" width={size} height={Math.round(size * 1.13)} aria-hidden="true">
        <ellipse cx="0" cy="128" rx="58" ry="7" fill="#DDCEAC" />
        {/* The body: a soft mound, wider at the bottom. */}
        <path
          d="M-56 124 C-58 92 -44 70 -34 46 C-26 26 -16 6 0 6 C16 6 26 26 34 46 C44 70 58 92 56 124 Z"
          fill="#FFFFFF"
          stroke="#48402F"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Teddy-bear eyes: solid little buttons with a white shine, grouped so they blink together. */}
        <g className="twin-eyes">
          <circle cx="-14" cy="42" r="4.6" fill="#2b2620" />
          <circle cx="14" cy="42" r="4.6" fill="#2b2620" />
          <circle cx="-12.4" cy="40.2" r="1.5" fill="#FFFFFF" />
          <circle cx="15.6" cy="40.2" r="1.5" fill="#FFFFFF" />
        </g>
        <ellipse cx="0" cy="58" rx="5" ry="4" fill="#F3B6C2" />
        <SpiralCheeks />
        <path d="M-6 68 Q-3 72 0 68 Q3 72 6 68" fill="none" stroke="#48402F" strokeWidth="1.4" strokeLinecap="round" />
        <HeldItem item={holding} />
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
