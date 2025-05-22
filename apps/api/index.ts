console.log(
  `[${new Date().toISOString()}] --- index.ts TOP LEVEL LOG --- Module a`
);
import express, { Request, Response, Application, NextFunction } from "express";
console.log(
  `[${new Date().toISOString()}] --- index.ts TOP LEVEL LOG --- Module b`
);

const app: Application = express();
const PORT: number = parseInt(process.env.PORT || "3001", 10);

// Middleware to parse JSON request bodies
app.use(express.json());

// This route is active if the request path does NOT start with /api/services/
app.get("/", (req: Request, res: Response) => {
  console.log(
    `[${new Date().toISOString()}] --- index.ts app.get("/") HIT ---`
  );
  res.status(200).json({
    message: "API Main Entry Point. Services are under /api/services/...",
    timestamp: new Date().toISOString(),
  });
});

// Catch-all 404 for routes handled by this index.ts instance.
// Vercel handles 404s for /api/services/* routes if no matching file is found.
app.use((req: Request, res: Response) => {
  if (!req.path.startsWith("/api/services/")) {
    // Only handle if not a service path
    res
      .status(404)
      .json({ message: `Route ${req.path} not found on main app.` });
  }
  // If it's an /api/services/ path, Vercel's routing should have handled it.
  // If it reaches here, it's an unexpected state, but we avoid sending a double 404.
});

// Basic error handler for this index.ts Express app.
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error(`Error in main index.ts: ${err.stack}`);
  // Avoid sending detailed error messages in production for security.
  const errorMessage =
    process.env.NODE_ENV === "production"
      ? "An unexpected error occurred on the main app."
      : err.message;
  if (!res.headersSent) {
    res.status(500).json({
      message: "Main app server error.",
      error: errorMessage,
    });
  }
});

// Start the server only when not running on Vercel.
// Vercel manages the server lifecycle in the deployed environment.
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(
      `Main Express app (index.ts) is running locally on http://localhost:${PORT}`
    );
    console.log(`  - Root: http://localhost:${PORT}/`);
    console.log(
      "  - Note: Service functions (e.g., /api/services/test-service) are best tested locally using `vercel dev`"
    );
  });
}

// Export the Express app for Vercel.
export default app;
