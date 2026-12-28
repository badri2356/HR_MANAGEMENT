// "2026-12-27T09:30:00Z" -> "Just now", "5 min ago", "3 h ago", "Yesterday", "4 days ago" or "12 Dec 2026"
export function relativeTime(iso: string | null | undefined) {
  const date = new Date(iso ?? '')
  if (Number.isNaN(date.getTime())) return ''

  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}
