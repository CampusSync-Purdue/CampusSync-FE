import { useState, type ChangeEvent, type FormEvent } from "react"
import { Link, Navigate, useNavigate } from "react-router-dom"
import { AuthLayout } from "../components/layout/AuthLayout"
import { Alert } from "../components/ui/Alert"
import { Button } from "../components/ui/Button"
import { Field, TextInput } from "../components/ui/Field"
import { useAuth } from "../hooks/useAuth"
import type { LoginCredentials } from "../types/auth"

const initialCredentials: LoginCredentials = {
  email: "",
  password: "",
}

function LoginPage() {
  const { isAuthenticated, login } = useAuth()
  const navigate = useNavigate()

  const [credentials, setCredentials] =
    useState<LoginCredentials>(initialCredentials)

  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target

    setCredentials((current) => ({
      ...current,
      [name]: value,
    }))

    setError("")
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const email = credentials.email.trim()
    const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

    if (!email || !credentials.password) {
      setError("Enter both your email address and password.")
      return
    }

    if (!emailIsValid) {
      setError("Enter a valid email address.")
      return
    }

    setIsSubmitting(true)

    try {
      await login({
        ...credentials,
        email,
      })

      navigate("/dashboard", { replace: true })
    } catch (caughtError: unknown) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to sign in. Please try again.",
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      description="Sign in to reserve rooms and manage your bookings."
      footer={
        <p>
          New to CampusSync?{" "}
          <Link
            to="/register"
            className="font-semibold text-brand-600 hover:text-brand-700 hover:underline"
          >
            Create an account
          </Link>
        </p>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        <Field label="Email" htmlFor="email">
          <TextInput
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={credentials.email}
            onChange={handleChange}
            placeholder="you@school.edu"
            disabled={isSubmitting}
          />
        </Field>

        <div>
          <Field label="Password" htmlFor="password">
            <TextInput
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={credentials.password}
              onChange={handleChange}
              placeholder="Enter your password"
              disabled={isSubmitting}
            />
          </Field>

          <Link
            to="/forgot-password"
            className="mt-2 block text-right text-sm font-medium text-brand-600 transition hover:text-brand-700 hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        {error && <Alert tone="critical">{error}</Alert>}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting && (
            <span
              aria-hidden="true"
              className="size-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
            />
          )}

          {isSubmitting ? "Signing in\u2026" : "Sign in"}
        </Button>
      </form>
    </AuthLayout>
  )
}

export default LoginPage