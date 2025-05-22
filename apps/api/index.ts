// apps/api/index.ts
import express, { Request, Response, Application } from "express";
import dotenv from "dotenv";

dotenv.config();

const app: Application = express();
const PORT: number = parseInt(process.env.PORT || "3001", 10);

app.use(express.json());

app.get("/api/hello", (req: Request, res: Response) => {
  res.json({ message: "Hello from the Express API on Vercel!" });
});

app.get("/", (req: Request, res: Response) => {
  res.json({ message: "Hello from the Express API on Vercel!" });
});

// Only listen when not on Vercel
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server is running locally on http://localhost:${PORT}`);
  });
}

module.exports = app;
