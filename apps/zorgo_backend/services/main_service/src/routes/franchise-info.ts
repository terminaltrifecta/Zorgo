import { Hono } from "hono";
import { fetchFranchise } from "../../lib/locations";
import { fetchLogo } from "../../lib/logo";
import { fetchMenu } from "../../lib/menu";
import { fetchStyles } from "../../lib/styles";
import type { AppContext, AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

function authorizedFranchiseId(c: AppContext): number | null {
    const franchiseId = Number(c.req.param("franchiseId"));
    if (!Number.isInteger(franchiseId)) return null;
    if (!c.get("auth")?.franchiseIds.includes(franchiseId)) return null;
    return franchiseId;
}

// logo route
app.get("/logo/:franchiseId", async (c) => {
    const franchiseId = authorizedFranchiseId(c);
    if (franchiseId === null) return c.json({ error: "Not authorized for this franchise" }, 403);

    const logo = await fetchLogo(franchiseId);
    if (!logo) return c.json({ error: "Logo not found" }, 404);

    return c.body(await logo.blob.arrayBuffer(), 200, { "Content-Type": logo.contentType });
});

// menu route
app.get("/menu/:franchiseId", async (c) => {
    const franchiseId = authorizedFranchiseId(c);
    if (franchiseId === null) return c.json({ error: "Not authorized for this franchise" }, 403);

    const menu = await fetchMenu(franchiseId);
    return c.json({ data: menu });
});

// styles route
app.get("/styles/:franchiseId", async (c) => {
    const franchiseId = authorizedFranchiseId(c);
    if (franchiseId === null) return c.json({ error: "Not authorized for this franchise" }, 403);

    const styles = await fetchStyles(franchiseId);
    return c.json({ data: styles });
});

// franchise route (name, site_url, etc. — feeds the site's JSON-LD)
app.get("/franchise/:franchiseId", async (c) => {
    const franchiseId = authorizedFranchiseId(c);
    if (franchiseId === null) return c.json({ error: "Not authorized for this franchise" }, 403);

    const franchise = await fetchFranchise(franchiseId);
    return c.json({ data: franchise });
});

// add more routes for fetching info about a franchise

export default app;
