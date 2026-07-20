import { Hono } from "hono";
import { fetchMenu } from "../../lib/menu";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.get("/:franchiseId", async (c) => {
	const franchiseId = Number(c.req.param("franchiseId"));
	if (isNaN(franchiseId)) return c.json({ error: "Invalid franchiseId" }, 400);
	const menu = await fetchMenu(franchiseId);
	return c.json({ menu });
});

export default app;
