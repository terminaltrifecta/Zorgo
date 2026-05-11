import type { NextPageContext } from "next"

type ErrorPageProps = {
  statusCode?: number
}

function ErrorPage({ statusCode = 500 }: ErrorPageProps) {
  const title = statusCode === 404 ? "Page not found" : "Something went wrong"
  const message =
    statusCode === 404
      ? "The page you were looking for does not exist or may have moved."
      : "An unexpected error occurred while loading this page."

  return (
    <main className="min-h-[60vh] flex items-center justify-center px-6 py-20">
      <div className="max-w-xl text-center space-y-5">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-stone-400">{statusCode}</p>
        <h1 className="text-4xl font-extrabold text-zestia-red-500">{title}</h1>
        <p className="text-base leading-relaxed text-stone-600">{message}</p>
        {/* Plain <a>: avoid next/link on this Pages error page during prerender. */}
        <a
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-zestia-red-500 px-6 py-3 font-bold text-white transition hover:bg-zestia-red-600"
        >
          Back to home
        </a>
      </div>
    </main>
  )
}

ErrorPage.getInitialProps = ({ res, err }: NextPageContext) => {
  const statusCode = res?.statusCode ?? err?.statusCode ?? 500
  return { statusCode }
}

export default ErrorPage
