// A tiny round avatar: the twin's face in the person's colour, with their extra.

import { useId } from 'react'
import { AVATAR_COLORS, type Avatar, type AvatarExtra, DEFAULT_AVATAR } from '../avatars.ts'
import { SpiralCheeks } from './SpiralCheeks.tsx'

const INK = '#48402F'

// The extras, drawn on the same grid as the face (eyes at y 42, mouth at y 68).
function Extra({ extra }: { extra: AvatarExtra }) {
  if (extra === 'bow') {
    return (
      <g transform="translate(18 16) rotate(18)">
        <path d="M0 0 L-12 -7 V7 Z M0 0 L12 -7 V7 Z" fill="#E8A3B3" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
        <circle r="3.4" fill="#D98599" stroke={INK} strokeWidth="1.2" />
      </g>
    )
  }
  if (extra === 'beanie') {
    return (
      <g>
        <path d="M-29 31 C-27 12 -15 1 0 1 C15 1 27 12 29 31 Z" fill="#9DB08A" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
        <rect x="-31" y="26" width="62" height="9" rx="4" fill="#7E9269" stroke={INK} strokeWidth="1.4" />
        <circle cy="-2" r="6" fill="#F4EDDF" stroke={INK} strokeWidth="1.4" />
      </g>
    )
  }
  if (extra === 'sprout') {
    return (
      <g transform="translate(0 4)" stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
        <path d="M0 7 V-3" fill="none" strokeLinecap="round" />
        <path d="M0 -2 C-4 -12 -15 -12 -17 -6 C-12 -1 -4 -1 0 -2 Z" fill="#9DB08A" />
        <path d="M0 -2 C4 -11 14 -12 16 -6 C12 -1 4 -1 0 -2 Z" fill="#B8C9A3" />
      </g>
    )
  }
  if (extra === 'glasses') {
    return (
      <g fill="rgba(255,255,255,0.35)" stroke={INK} strokeWidth="1.8">
        <circle cx="-14" cy="42" r="9" />
        <circle cx="14" cy="42" r="9" />
        <path d="M-5 41 Q0 38 5 41" fill="none" />
      </g>
    )
  }
  if (extra === 'blush') {
    return (
      <g fill="#F0A8B6" opacity="0.75">
        <ellipse cx="-24" cy="56" rx="6" ry="3.5" />
        <ellipse cx="24" cy="56" rx="6" ry="3.5" />
      </g>
    )
  }
  if (extra === 'cookie') {
    return (
      <g>
        <circle cx="20" cy="80" r="10" fill="#B97A45" stroke="#7d4f2a" strokeWidth="1.2" />
        <circle cx="17" cy="77" r="1.6" fill="#4a2c16" />
        <circle cx="23" cy="83" r="1.6" fill="#4a2c16" />
        <circle cx="16" cy="84" r="1.3" fill="#4a2c16" />
      </g>
    )
  }
  return null
}

interface TwinAvatarProps {
  avatar?: Avatar | null // missing = the plain cream twin
  size?: number // pixels across
  label?: string // read out by screen readers; leave out when a name sits right next to it
}

export function TwinAvatar({ avatar, size = 32, label }: TwinAvatarProps) {
  const { color, extra } = avatar ?? DEFAULT_AVATAR
  const clipId = useId() // each avatar on the page needs its own clip name
  return (
    <svg
      className="twin-avatar"
      viewBox="-50 -10 100 100"
      width={size}
      height={size}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="0" cy="40" r="49" />
        </clipPath>
      </defs>
      <circle cx="0" cy="40" r="49" fill="#F4EDDF" stroke="#DDCEAC" strokeWidth="2" />
      <g clipPath={`url(#${clipId})`}>
        {/* The top of the twin's soft mound, in the person's colour. */}
        <path
          d="M-56 124 C-58 92 -44 70 -34 46 C-26 26 -16 6 0 6 C16 6 26 26 34 46 C44 70 58 92 56 124 Z"
          fill={AVATAR_COLORS[color]}
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="-14" cy="42" r="4.6" fill="#2b2620" />
        <circle cx="14" cy="42" r="4.6" fill="#2b2620" />
        <circle cx="-12.4" cy="40.2" r="1.5" fill="#FFFFFF" />
        <circle cx="15.6" cy="40.2" r="1.5" fill="#FFFFFF" />
        <ellipse cx="0" cy="58" rx="5" ry="4" fill="#F3B6C2" />
        <SpiralCheeks />
        <path d="M-6 68 Q-3 72 0 68 Q3 72 6 68" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
        <Extra extra={extra} />
      </g>
    </svg>
  )
}
