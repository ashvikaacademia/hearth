// The footer on every page: copyright, and links to the accessibility guide and the privacy policy.

// Worked out once when the app loads, not on every redraw.
const YEAR = new Date().getFullYear()

export function SiteFooter() {
  return (
    <p className="site-footer">
      © {YEAR} Hearth · <a href="#accessibility">Accessibility</a> · <a href="#privacy">Privacy policy</a>
    </p>
  )
}
