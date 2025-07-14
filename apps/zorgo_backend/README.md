# Zorgo Backend API

## Overview

This directory contains the backend API services for the Zorgo platform. These services are built as serverless functions (e.g., using Vercel Functions or AWS Lambda) and handle various aspects of the Zorgo application, including:

- User authentication and authorization
- Restaurant and menu management
- Order processing
- Payment integration
- Notifications
- Interactions with the Supabase database and other third-party services.

The backend is designed to be scalable and maintainable, with services organized by functionality.

## Adding a New Service

Simple guide for creating new API services.

### 1. Create Service File

Create `services/your-service-name.ts`:

```typescript
import express, { Router } from "express";

const app = express();
app.use(express.json());

const router = Router();

// GET endpoint
router.get("/", (req, res) => {
  res.status(200).json({
    message: "Hello from your-service-name!",
    timestamp: new Date().toISOString(),
    queryParameters: req.query,
  });
});

// POST endpoint
router.post("/", (req, res) => {
  res.status(201).json({
    message: "Data received by your-service-name!",
    dataReceived: req.body,
    timestamp: new Date().toISOString(),
  });
});

// Mount router
app.use("/", router);

export default app;
```

### 2. Update vercel.json

Add your service to the `functions` and `routes` sections:

```json
{
  "functions": {
    "services/your-service-name.ts": {
      "runtime": "@vercel/node"
    }
  },
  "routes": [
    {
      "src": "/your-service-name",
      "dest": "/services/your-service-name.ts"
    }
  ]
}
```

### 3. Deploy

Your service is now available at:

```
api.zorgotech.com/your-service-name
```

## Service File Structure

The typical structure for services within this backend is:
```
apps/zorgo_backend/
├── api/
│   ├── services/
│   │   ├── service-one.ts
│   │   └── service-two.ts
│   ├── index.ts  // Main entry or router for all services
├── vercel.json     // Deployment configuration for Vercel
└── package.json    // Dependencies
```

## Authentication and Authorization

-   **Mechanism:** Describe the primary authentication method used (e.g., JWTs, Supabase Auth, OAuth).
-   **Token Handling:** Explain how tokens are issued, validated, and refreshed.
-   **Authorization:** Detail how routes and resources are protected (e.g., role-based access control, checking user permissions). Mention if Supabase RLS (Row Level Security) is used.
-   **Key Endpoints:** List important auth-related endpoints (e.g., `/auth/login`, `/auth/register`, `/auth/refresh-token`).

*(Developer Note: Specific details for the above points need to be filled in based on the actual implementation. This README provides a template.)*

## Error Handling and Logging

-   **Standard Error Responses:** Define a consistent error response format that services should return (e.g., `{ "statusCode": 400, "error": "Bad Request", "message": "Invalid input parameters" }`).
-   **HTTP Status Codes:** Outline the conventional use of HTTP status codes (e.g., 200 for OK, 201 for Created, 400 for Bad Request, 401 for Unauthorized, 403 for Forbidden, 500 for Internal Server Error).
-   **Logging:**
    -   Specify the logging library or mechanism used (e.g., Vercel logs, a third-party logging service).
    -   What information should be logged (e.g., request details, error stacks, important business events)?
    -   Are there different log levels (debug, info, warn, error)?
-   **Monitoring:** Briefly mention if any monitoring tools (e.g., Sentry, Datadog) are integrated.

*(Developer Note: Specific details for error handling, logging practices, and monitoring tools need to be documented based on the project's setup.)*

## Environment Variables

-   Crucial configuration, such as database connection strings, API keys for third-party services (Stripe, SendGrid, etc.), and JWT secrets, should be managed via environment variables.
-   Refer to a `.env.example` file if available, or list the required environment variables here.
-   **NEVER** commit sensitive keys or production environment variables to the repository.

*(Developer Note: List required environment variables or point to an example file.)*

## Testing Locally

```bash
vercel dev
# Test: http://localhost:3000/your-service-name
```

That's it! 🚀
