// Turns the first letter of what you typed into a capital, as you type:
// "made ginger cookies" -> "Made ginger cookies". Leading spaces are kept.
// Words with a capital already inside ("iPhone", "eBay") are left alone.
export function capitalizeFirst(text: string): string {
  return text.replace(/^(\s*)(\p{Ll})(?!\p{Lu})/u, (_match, spaces: string, letter: string) => spaces + letter.toUpperCase())
}
