console.log(
  `[${new Date().toISOString()}] --- test-service.ts TOP LEVEL LOG --- Module c`
);
import type { VercelRequest, VercelResponse } from "@vercel/node";

console.log(
  `[${new Date().toISOString()}] --- test-service.ts TOP LEVEL LOG --- Module d`
);

// Export a handler function directly instead of an Express app
export default function handler(req: VercelRequest, res: VercelResponse) {
  console.log(
    `[${new Date().toISOString()}] --- test-service.ts handler HIT --- Method: ${req.method}`
  );

  // Development CORS (current)
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  // Production CORS (uncomment and replace above in production)
  // res.setHeader("Access-Control-Allow-Origin", "https://yourdomain.com");
  // res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  // res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  // res.setHeader("Access-Control-Allow-Credentials", "true");
  // res.setHeader("Access-Control-Max-Age", "86400"); // Cache preflight for 24 hours

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method === "GET") {
    console.log(
      `[${new Date().toISOString()}] --- test-service.ts GET handler HIT ---`
    );

    return res.status(200).json({
      message: "Hello from GET Test Service (Serverless Function)!",
      timestamp: new Date().toISOString(),
      method: req.method,
      url: req.url,
    });
  }

  if (req.method === "POST") {
    console.log(
      `[${new Date().toISOString()}] --- test-service.ts POST handler HIT ---`
    );

    return res.status(201).json({
      message: "Hello from POST Test Service (Serverless Function)!",
      dataReceived: req.body,
      timestamp: new Date().toISOString(),
      vercel_routed_path: req.url,
      method: req.method,
    });
  }

  // Handle other methods
  res.setHeader("Allow", ["GET", "POST"]);
  return res.status(405).json({
    message: `Method ${req.method} not allowed`,
    allowedMethods: ["GET", "POST"],
  });
}
