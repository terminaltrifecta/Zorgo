import { Hono } from "hono";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.get("/", async (c) => {
	const { origins, destination } = c.req.query();

	if (!origins || !destination) {
		return c.json({ error: "Missing origins or destination" }, 400);
	}

	const url = new URL("https://maps.googleapis.com/maps/api/distancematrix/json");
	url.searchParams.set("origins", origins);
	url.searchParams.set("destinations", destination);
	url.searchParams.set("units", "imperial");
	url.searchParams.set("key", process.env.GOOGLE_MAPS_API_KEY!);

	const response = await fetch(url.toString());
	const data = await response.json();

	if (data.status !== "OK") {
		return c.json({ error: "Distance Matrix error", details: data.status }, 502);
	}

	return c.json(data);
});

export default app;
