import { ButtonLink } from "../components/ui/Button"
import { BrandMark } from "../components/layout/BrandMark"

function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 py-12 text-center">
      <BrandMark />

      <p className="mt-10 text-sm font-semibold tracking-[0.12em] text-brand-600 uppercase">
        404
      </p>

      <h1 className="mt-2 text-3xl font-bold text-ink">Page not found</h1>

      <p className="mt-3 max-w-sm text-sm leading-6 text-ink-muted">
        The page you requested does not exist or may have moved.
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink to="/dashboard">Go to dashboard</ButtonLink>
        <ButtonLink to="/rooms/availability" variant="secondary">
          Find a room
        </ButtonLink>
      </div>
    </main>
  )
}

export default NotFoundPage
