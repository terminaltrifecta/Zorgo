import Link from "next/link";

// min-h-full, not a viewport height: this renders inside the layout’s
// <main>, between a real header and footer, so centring on the viewport would
// push it below the fold.
export default function NotFound() {
    return (
        <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-4 px-4 py-24 text-center">
            <p className="text-6xl font-black text-primary">404</p>
            <h1 className="text-3xl font-bold">We can&apos;t find that page</h1>
            <p className="opacity-70">
                It may have moved, or the link that brought you here is out of date.
            </p>
            <Link
                href="/"
                className="mt-2 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors duration-300 hover:bg-primary/80"
            >
                Back to the home page
            </Link>
        </div>
    );
}
