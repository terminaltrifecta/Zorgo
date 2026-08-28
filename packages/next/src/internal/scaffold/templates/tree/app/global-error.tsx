"use client";

// The root layout is what failed, so this renders its own <html>/<body> and
// cannot rely on globals.css having loaded — hence the inline styles.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
    return (
        <html lang="en">
            <body
                style={{
                    minHeight: "100vh",
                    margin: 0,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "1rem",
                    padding: "1rem",
                    textAlign: "center",
                    fontFamily: "system-ui, sans-serif",
                }}
            >
                <h1>Something went wrong</h1>
                <button type="button" onClick={() => reset()}>
                    Try again
                </button>
            </body>
        </html>
    );
}
