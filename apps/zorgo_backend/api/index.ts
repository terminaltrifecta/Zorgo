console.log(
  `[${new Date().toISOString()}] --- index.ts TOP LEVEL LOG --- Module a`
);
import type { VercelRequest, VercelResponse } from "@vercel/node";

console.log(
  `[${new Date().toISOString()}] --- index.ts TOP LEVEL LOG --- Module b`
);

export default function handler(req: VercelRequest, res: VercelResponse) {
  console.log(
    `[${new Date().toISOString()}] --- index.ts handler HIT --- Method: ${req.method}`
  );

  if (req.method === "GET") {
    console.log(`[${new Date().toISOString()}] --- index.ts GET "/" HIT ---`);

    return res.status(200).json({
      message: "API Main Entry Point. Services are under /api/services/...",
      timestamp: new Date().toISOString(),
      method: req.method,
      url: req.url,
    });
  }

  // Handle other methods
  res.setHeader("Allow", ["GET"]);
  return res.status(405).json({
    message: `Method ${req.method} not allowed`,
    allowedMethods: ["GET"],
  });
}
