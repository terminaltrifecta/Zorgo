import type { VercelRequest, VercelResponse } from "@vercel/node";
import express, { Router } from "express";

// Initialize a new Express app for this specific serverless function.
const app = express();

// Middleware to parse JSON request bodies.
app.use(express.json());

// Create an Express Router.
const router = Router();

// This handler corresponds to a GET request to /api/services/test-service
router.get("/", (req, res) => {
  res.status(200).json({
    message: "Hello from GET Test Service (Express in Serverless Function)!",
    timestamp: new Date().toISOString(),
    queryParameters: req.query,
    // req.url will be the full path that Vercel routed, e.g., /api/services/test-service
    vercel_routed_path: req.url,
  });
});

// This handler corresponds to a POST request to /api/services/test-service
router.post("/", (req, res) => {
  res.status(201).json({
    message: "Hello from POST Test Service (Express in Serverless Function)!",
    dataReceived: req.body,
    timestamp: new Date().toISOString(),
    vercel_routed_path: req.url,
  });
});

// Mount the router.
// Since req.url within this function will be the full path (e.g., /api/services/test-service)
// due to Vercel's routing, the Express app needs to match this full path.
app.use("/api/services/test-service", router);

// Export the Express app. Vercel's @vercel/node builder can handle this.
export default app;
