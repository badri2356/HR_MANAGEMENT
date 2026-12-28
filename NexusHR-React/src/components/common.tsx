import type { ReactNode } from 'react'
import { useTheme } from '../context/ThemeContext'
import { Icon } from './Icon'
import { NotificationBell } from './NotificationBell'

// Small building blocks used on many pages.

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="flex items-center justify-center rounded-full bg-acc text-[#14181D]"
        style={{ width: size, height: size }}
      >
        <Icon name="logo" strokeWidth={2} />
      </span>
      <span className="text-[22px] font-semibold tracking-tight">NexusHR</span>
    </div>
  )
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
  return (
    <button type="button" className="round-btn" onClick={toggleTheme} aria-label={label} title={label}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  )
}

export function Avatar({ text, size = 46, accent = false }: { text: string; size?: number; accent?: boolean }) {
  return (
    <span
      className={`flex flex-none items-center justify-center rounded-full font-semibold ${
        accent ? 'bg-acc text-[#14181D]' : 'border border-line bg-solid text-ink'
      }`}
      style={{ width: size, height: size, fontSize: size / 3.1 }}
    >
      {text}
    </span>
  )
}

// Page title + subtitle on the left, buttons on the right.
// "relative": the bell's dropdown is placed under this header.
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="relative flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-col gap-2.5">
        <h1 className="big m-0 text-[44px] md:text-[48px]">{title}</h1>
        {subtitle && <p className="m-0 text-base text-muted">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        {actions}
        <NotificationBell />
        <ThemeToggle />
      </div>
    </header>
  )
}

// Yellow bar on a striped track, e.g. attendance 73.7%
export function ProgressBar({ value, max = 100, dark = false }: { value: number; max?: number; dark?: boolean }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return (
    <span className="hatch flex h-2.5 overflow-hidden rounded-full bg-track" role="presentation">
      <span className={`rounded-full ${dark ? 'bg-dark' : 'bg-acc'}`} style={{ width: `${pct}%` }} />
    </span>
  )
}

// Small coloured label: "Active", "Medium · 50" ...
export function Chip({ children, tone = 'acc' }: { children: ReactNode; tone?: 'acc' | 'dark' | 'outline' }) {
  const styles = {
    acc: 'bg-acc text-[#14181D]',
    dark: 'bg-dark text-dark-ink',
    outline: 'border border-track',
  }
  return (
    <span className={`whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-semibold ${styles[tone]}`}>
      {children}
    </span>
  )
}

// One upright bar, e.g. an engagement score of 4 out of 5
export function VerticalBar({ label, value, max, weakest = false, height = 120 }: { label: string; value: number; max: number; weakest?: boolean; height?: number }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-2.5">
      <div className="hatch flex w-3.5 items-end rounded-full bg-track" style={{ height }} role="img" aria-label={`${label}: ${value} out of ${max}`}>
        <div className={`w-3.5 rounded-full ${weakest ? 'bg-dark' : 'bg-acc'}`} style={{ height: `${(value / max) * 100}%` }} />
      </div>
      <span className="text-center text-[13px] text-muted">{label}</span>
    </div>
  )
}

// Shown when a login has no employee record (GET /api/employees/me answers 404)
export function NoProfilePanel() {
  return (
    <section className="glass flex flex-col gap-2 p-8">
      <h2 className="m-0 text-2xl font-normal">No employee profile yet</h2>
      <p className="m-0 text-muted">Your login isn’t linked to an employee record. Please contact HR.</p>
    </section>
  )
}
