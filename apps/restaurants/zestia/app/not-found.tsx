import Link from "next/link"

/**
 * App Router 404. Keeps custom UI without pages/404, which can fail static
 * analysis (INVALID_DEFAULT_EXPORT / isValidElementType) on some Node.toolchain combos.
 */
export default function NotFound() {
  return (
    <main className="min-h-[60vh] flex items-center justify-center px-6 py-20">
      <div className="max-w-xl text-center space-y-5">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-stone-400">404</p>
        <h1 className="text-4xl font-extrabold text-zestia-red-500">Page not found</h1>
        <p className="text-base leading-relaxed text-stone-600">
          The page you were looking for does not exist or may have moved.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-zestia-red-500 px-6 py-3 font-bold text-white transition hover:bg-zestia-red-600"
        >
          Back to home
        </Link>
      </div>
    </main>
  )
}
