import type { Request, Response, NextFunction } from "express";

type AsyncHandler = (
	req: Request,
	res: Response,
	next: NextFunction,
) => Promise<void>;

/**
 * Forwards unhandled async rejections to Express's error middleware (next(err))
 * instead of leaving them as unhandled promise rejections.
 * Required in Express 4; Express 5 handles this natively.
 *
 * Pair with the ZodError-aware error handler in server.ts.
 */
export const asyncRoute =
	(fn: AsyncHandler) =>
	(req: Request, res: Response, next: NextFunction): void => {
		fn(req, res, next).catch(next);
	};
