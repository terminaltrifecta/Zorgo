console.log(
  `[${new Date().toISOString()}] --- test-service.ts TOP LEVEL LOG --- Module c`
);
import type { VercelRequest, VercelResponse } from "@vercel/node";
import express, { Router } from "express";
console.log(
  `[${new Date().toISOString()}] --- test-service.ts TOP LEVEL LOG --- Module d`
);

// Initialize a new Express app for this specific serverless function.
const app = express();

// Middleware to parse JSON request bodies.
app.use(express.json());

// Create an Express Router.
const router = Router();

// This handler corresponds to a GET request, now directly at the function's root
router.get("/", (req, res) => {
  console.log(
    `[${new Date().toISOString()}] --- test-service.ts router.get("/") HIT ---`
  );
  res.status(200).json({
    message: "Hello from GET Test Service (Express in Serverless Function)!",
    // ...
  });
});

// This handler corresponds to a POST request, now directly at the function's root
router.post("/", (req, res) => {
  res.status(201).json({
    message: "Hello from POST Test Service (Express in Serverless Function)!",
    dataReceived: req.body,
    timestamp: new Date().toISOString(),
    vercel_routed_path: req.url, // req.url here will be '/' or similar
  });
});

// Mount the router at the base path of this serverless function.
app.use("/", router);

// Export the Express app. Vercel's @vercel/node builder can handle this.
export default app;
