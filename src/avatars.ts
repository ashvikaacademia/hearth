// Profile avatars: the twin's face in a pastel colour, with one small extra (a bow, a beanie…).
// Saved as two short words, e.g. { color: 'sage', extra: 'beanie' }.

export const AVATAR_COLORS = {
  cream: '#FFFFFF',
  butter: '#F6ECC2',
  peach: '#F6D9C6',
  rose: '#F3D3DA',
  sage: '#DCE7CD',
  sky: '#D7E3EE',
  lilac: '#E4DBEF',
} as const
export type AvatarColor = keyof typeof AVATAR_COLORS

export const AVATAR_EXTRAS = ['none', 'bow', 'beanie', 'sprout', 'glasses', 'blush', 'cookie'] as const
export type AvatarExtra = (typeof AVATAR_EXTRAS)[number]

export const AVATAR_EXTRA_LABELS: Record<AvatarExtra, string> = {
  none: 'Nothing',
  bow: 'Bow',
  beanie: 'Beanie',
  sprout: 'Sprout',
  glasses: 'Glasses',
  blush: 'Rosy cheeks',
  cookie: 'Cookie',
}

export interface Avatar {
  color: AvatarColor
  extra: AvatarExtra
}

export const DEFAULT_AVATAR: Avatar = { color: 'cream', extra: 'none' }

/** An avatar read back from the database, or null if it isn't one. */
export function parseAvatar(value: unknown): Avatar | null {
  if (typeof value !== 'object' || value === null) return null
  const { color, extra } = value as Record<string, unknown>
  if (typeof color !== 'string' || !(color in AVATAR_COLORS)) return null
  if (!AVATAR_EXTRAS.includes(extra as AvatarExtra)) return null
  return { color: color as AvatarColor, extra: extra as AvatarExtra }
}

export function sameAvatar(a: Avatar | null | undefined, b: Avatar | null | undefined): boolean {
  return a?.color === b?.color && a?.extra === b?.extra
}
