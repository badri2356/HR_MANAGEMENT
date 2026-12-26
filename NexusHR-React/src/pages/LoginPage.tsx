import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { errorMessage } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { Logo, ThemeToggle } from '../components/common'

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@nexushr.com' },
  { role: 'HR', email: 'hr@nexushr.com' },
  { role: 'Manager', email: 'priya@nexushr.com' },
  { role: 'Employee', email: 'rohit@nexushr.com' },
]

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // api.ts sends people here with ?session=expired when their token stops working
  const sessionEnded = params.get('session') === 'expired'
  const goTo = (location.state as { from?: string } | null)?.from ?? '/dashboard'

  if (user) return <Navigate to={goTo} replace />

  async function handleSubmit(e: FormEvent) {
    e.preventDefault() // stop the browser from reloading the page
    setError('')
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      navigate(goTo, { replace: true })
    } catch (err) {
      setError(errorMessage(err, 'Wrong email or password.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-wrap items-center justify-center gap-12 px-6 pb-12 pt-28 md:px-16">
      <div className="absolute left-6 right-6 top-8 flex items-center justify-between md:left-10 md:right-10">
        <Logo size={44} />
        <ThemeToggle />
      </div>

      <div className="flex max-w-[640px] flex-[1_1_440px] flex-col gap-7">
        <h1 className="big m-0 text-[52px] md:text-[76px]">
          Your whole workforce, in one calm place.
        </h1>
        <p className="m-0 max-w-[480px] text-[19px] leading-relaxed text-muted">
          Onboarding, attendance, leave, payroll, performance and AI insights for every employee, from first day to last.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <span className="pill pill-acc cursor-default">Attrition risk</span>
          <span className="pill cursor-default">Skill gaps</span>
          <span className="pill cursor-default">Real-time alerts</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="glass flex w-full max-w-[460px] flex-col gap-5 p-8 md:p-10" noValidate>
        <div className="flex flex-col gap-1.5">
          <h2 className="m-0 text-[34px] font-normal">Sign in</h2>
          <p className="m-0 text-base text-muted">Welcome back. Use your work email.</p>
        </div>

        {sessionEnded && !error && (
          <p role="status" className="card-dark m-0 rounded-2xl px-4 py-3 text-[15px]">
            Your session has ended. Please log in again.
          </p>
        )}
        {error && (
          <p role="alert" className="m-0 rounded-2xl border border-danger px-4 py-3 text-[15px] text-danger">
            {error}
          </p>
        )}

        <label className="flex flex-col gap-2 text-[15px] font-medium">
          Work email
          <input
            className="field"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@nexushr.com"
          />
        </label>

        <label className="flex flex-col gap-2 text-[15px] font-medium">
          <span className="flex justify-between">
            Password
            {/* We'll build this page next: POST /api/auth/forgot-password */}
            <a href="/forgot-password" className="font-medium text-ink">Forgot password?</a>
          </span>
          <input
            className="field"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        <button type="submit" className="pill pill-acc h-14 text-[17px] font-semibold" disabled={submitting || !email || !password}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>

        <div className="card grid grid-cols-2 gap-x-4 gap-y-3 px-5 py-4 text-sm">
          <span className="col-span-2 font-semibold">Demo accounts (click to fill)</span>
          {DEMO_ACCOUNTS.map((a) => (
            <button
              key={a.email}
              type="button"
              onClick={() => setEmail(a.email)}
              className="cursor-pointer rounded-xl border-0 bg-transparent p-0 text-left font-[inherit] text-ink"
            >
              <b className="font-semibold">{a.role}</b>
              <br />
              <span className="text-muted">{a.email}</span>
            </button>
          ))}
        </div>
      </form>
    </div>
  )
}
