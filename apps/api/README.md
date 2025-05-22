# API Backend - Serverless Express on Vercel

This project uses Vercel's file-system routing for API endpoints. Each `.ts` file in the `apps/api/services/` directory becomes a separate serverless function.

## Project Structure (`apps/api/`)

apps/api/├── services/ # Your API functions live here│ └── example-service.ts # e.g., handles /api/services/example-service├── index.ts # Handles root path (/) and non-service routes├── package.json├── tsconfig.json└── vercel.json

## How to Add a New API Endpoint (Service)

Let's say you want to create an endpoint at `/api/services/my-new-function`.

1.  **Create the File**:
    Create a new TypeScript file inside the `apps/api/services/` directory.

    - **File path**: `apps/api/services/my-new-function.ts`

2.  **Write Your Function Code**:
    Open `apps/api/services/my-new-function.ts` and add your Express logic:

    ```typescript
    // apps/api/services/my-new-function.ts
    import express, { Router, Request, Response } from "express";

    const app = express();
    app.use(express.json()); // To parse JSON request bodies

    const router = Router();

    // This will handle GET requests to /api/services/my-new-function
    router.get("/", (req: Request, res: Response) => {
      res.status(200).json({ message: "Response from my-new-function GET" });
    });

    // This will handle POST requests to /api/services/my-new-function
    router.post("/", (req: Request, res: Response) => {
      const requestData = req.body;
      res.status(201).json({
        message: "Response from my-new-function POST",
        receivedData: requestData,
      });
    });

    // Mount the router to the path Vercel routes to this file
    app.use("/api/services/my-new-function", router);

    export default app; // Export the Express app for Vercel
    ```

3.  **How It Works with Vercel**:

    - Your `vercel.json` is configured to look for files in the `services/` directory.
    - A request to `/api/services/my-new-function` will be automatically routed by Vercel to execute `services/my-new-function.ts`.
    - The `app.use('/api/services/my-new-function', router);` line inside your file ensures the Express router correctly handles the request based on the full path.

4.  **Deploy & Test**:
    - Commit and push your changes. Vercel will build and deploy your new function.
    - You can then access your new endpoint at `https://<your-vercel-app-url>/api/services/my-new-function`.

## Local Development

- To test your API locally, including the serverless functions, use the Vercel CLI:
  ```bash
  vercel dev
  ```
  This command emulates the Vercel environment.

## Root `index.ts`

- The `apps/api/index.ts` file handles routes that are _not_ part of `/api/services/...` (e.g., the root `/` path). You generally won't need to modify it when adding new service functions.
