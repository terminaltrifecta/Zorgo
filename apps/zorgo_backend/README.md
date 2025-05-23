# API Services

Simple guide for creating new API services.

## Adding a New Service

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

## File Structure

```
apps/api/
├── services/
│   ├── test-service.ts
│   └── your-service-name.ts
├── index.ts
├── vercel.json
└── package.json
```

## Testing Locally

```bash
vercel dev
# Test: http://localhost:3000/your-service-name
```

That's it! 🚀
