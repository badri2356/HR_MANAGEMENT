// Shared by all three dashboards.

// "Good morning, Priya Shah". Without a name (still loading): "Good morning"
export function greeting(name?: string) {
  const h = new Date().getHours()
  const text = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
  return name ? `${text}, ${name}` : text
}

// "Saturday, 26 December 2026"
export function todayText() {
  return new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}
