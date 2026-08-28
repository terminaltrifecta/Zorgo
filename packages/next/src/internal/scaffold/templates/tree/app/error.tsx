"use client";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
    return (
        <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-4 px-4 py-24 text-center">
            <h1 className="text-3xl font-bold">Something went wrong</h1>
            <p className="opacity-70">
                That one is on us. Try again, and if it keeps happening give us a call.
            </p>
            <button
                type="button"
                onClick={() => reset()}
                className="mt-2 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors duration-300 hover:bg-primary/80"
            >
                Try again
            </button>
        </div>
    );
}
