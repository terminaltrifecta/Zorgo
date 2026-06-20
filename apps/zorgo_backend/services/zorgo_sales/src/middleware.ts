import { Request, Response, NextFunction } from "express";
import { supabase } from "../lib/clients";
import { DEVELOPER_EMAILS } from "@zorgo/universal/constants";

export async function requireTrustedUser(
	req: Request,
	res: Response,
	next: NextFunction,
) {
	const token = req.headers.authorization?.slice(7);
	if (!token) {
		res.status(401).json({ error: "unauthorized" });
		return;
	}

	const {
		data: { user },
		error,
	} = await supabase.auth.getUser(token);
	if (error || !user || !DEVELOPER_EMAILS.includes(user.email as any)) {
		res.status(403).json({ error: "forbidden" });
		return;
	}

	next();
}
