// 52600.5 -> "₹52,600.50". A missing amount shows as "—", not as ₹0.
export function rupees(amount: number | null | undefined) {
  if (amount == null) return '—'
  return '₹' + amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
