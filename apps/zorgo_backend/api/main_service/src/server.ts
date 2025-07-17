import express from "express";
import cors from "cors";
import dotenv from "dotenv";

// Import route handlers
import connectionTokenRoute from "./routes/connection-token";
import createPaymentIntentRoute from "./routes/create-payment-intent";
import printReceiptRoute from "./routes/print-receipt";
import sendReceiptRoute from "./routes/send-receipt";
import simulatePaymentSuccessRoute from "./routes/simulate-payment-success";
import testServiceRoute from "./routes/test-service";
import webhookRoute from "./routes/webhook";
import webhookStagingRoute from "./routes/webhook-staging";

// Load environment variables
dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT || "3000", 10);

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "main-api-service",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
  });
});

// Root endpoint
app.get("/", (req, res) => {
  res.json({
    message: "Zorgo Backend API - Main Service",
    version: "1.0.0",
    endpoints: [
      "/health",
      "/connection-token",
      "/create-payment-intent",
      "/print-receipt",
      "/send-receipt",
      "/simulate-payment-success",
      "/test-service",
      "/webhook",
      "/webhook-staging",
    ],
  });
});

// API Routes
app.use("/connection-token", connectionTokenRoute);
app.use("/create-payment-intent", createPaymentIntentRoute);
app.use("/print-receipt", printReceiptRoute);
app.use("/send-receipt", sendReceiptRoute);
app.use("/simulate-payment-success", simulatePaymentSuccessRoute);
app.use("/test-service", testServiceRoute);
app.use("/webhook", webhookRoute);
app.use("/webhook-staging", webhookStagingRoute);

// Handle 404
app.use("*", (req, res) => {
  res.status(404).json({
    error: "Route not found",
    service: "main-api-service",
    path: req.path,
    method: req.method,
    availableEndpoints: [
      "/health",
      "/connection-token",
      "/create-payment-intent",
      "/print-receipt",
      "/send-receipt",
      "/simulate-payment-success",
      "/test-service",
      "/webhook",
      "/webhook-staging",
    ],
  });
});

// Error handling middleware
app.use(
  (
    error: any,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    console.error("❌ Server error:", error);
    res.status(500).json({
      error: "Internal server error",
      message:
        process.env.NODE_ENV === "development"
          ? error.message
          : "Something went wrong",
    });
  }
);

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Main API Service running on port ${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/health`);
  console.log(`🌐 Environment: ${process.env.NODE_ENV || "development"}`);
});
