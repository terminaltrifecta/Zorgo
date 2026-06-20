import express from "express";

const router = express.Router();

router.get("/", async (req, res) => {
    const { origins, destination } = req.query;

    if (!origins || !destination) {
        return res.status(400).json({ error: "Missing origins or destination" });
    }

    const url = new URL("https://maps.googleapis.com/maps/api/distancematrix/json");
    url.searchParams.set("origins", origins as string);
    url.searchParams.set("destinations", destination as string);
    url.searchParams.set("units", "imperial");
    url.searchParams.set("key", process.env.GOOGLE_MAPS_API_KEY!);

    const response = await fetch(url.toString());
    const data = await response.json();

    if (data.status !== "OK") {
        return res.status(502).json({ error: "Distance Matrix error", details: data.status });
    }

    res.json(data);
});

router.options("/", (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.status(200).end();
});

export default router;