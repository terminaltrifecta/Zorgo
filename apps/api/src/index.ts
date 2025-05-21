import express, { Request, Response, Application } from "express";
import dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

const app: Application = express();
const PORT: number = parseInt(process.env.PORT || "3001", 10);

// Middleware to parse JSON bodies
app.use(express.json());

// A simple GET route
app.get("/api/hello", (req: Request, res: Response) => {
  res.json({ message: "Hello from the Express API on Vercel!" }); // Updated message for clarity
});

app.get("/", (req: Request, res: Response) => {
  res.send("Express API server is running (Vercel)!");
});

// --- Vercel specific export ---
// This exports the app for Vercel to use.
// Vercel will effectively "import" this app and handle the routing and listening.
export default app;

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server is running locally on http://localhost:${PORT}`);
  });
}
