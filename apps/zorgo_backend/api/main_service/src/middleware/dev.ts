import { NextFunction, Request, Response } from "express";

export async function devMiddleware(req: Request, res: Response, next: NextFunction) {
    if (process.env.NODE_ENV !== "development") {
        res.status(403).json({
            error: "This endpoint is only available in development mode",
        });
        return;
    }
    next();
}