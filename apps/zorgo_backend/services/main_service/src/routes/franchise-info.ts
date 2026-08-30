import { Hono } from "hono";
import { fetchPublicFeatureConfig } from "../../lib/featureConfig";
import { fetchFranchise, fetchPublicLocations } from "../../lib/locations";
import { fetchLogo } from "../../lib/logo";
import { fetchMenu } from "../../lib/menu";
import { fetchStyles } from "../../lib/styles";
import { requireAccess, type AppContext, type AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const franchiseParam = (c: AppContext) => {
    const franchiseId = Number(c.req.param("franchiseId"));
    return Number.isInteger(franchiseId) ? franchiseId : null;
};

app.use("/:route/:franchiseId", requireAccess<AppContext>({ franchiseOf: franchiseParam }));

// logo route
app.get("/logo/:franchiseId", async (c) => {
    const logo = await fetchLogo(Number(c.req.param("franchiseId")));
    if (!logo) return c.json({ error: "Logo not found" }, 404);

    return c.body(await logo.blob.arrayBuffer(), 200, { "Content-Type": logo.contentType });
});

// menu route
app.get("/menu/:franchiseId", async (c) => {
    const menu = await fetchMenu(Number(c.req.param("franchiseId")));
    return c.json({ data: menu });
});

// styles route
app.get("/styles/:franchiseId", async (c) => {
    const styles = await fetchStyles(Number(c.req.param("franchiseId")));
    return c.json({ data: styles });
});

// franchise route (name, site_url, etc. — feeds the site's JSON-LD)
app.get("/franchise/:franchiseId", async (c) => {
    const franchise = await fetchFranchise(Number(c.req.param("franchiseId")));
    return c.json({ data: franchise });
});

// locations route (address, coordinates, weekly hours — feeds OpenStatus,
// the locations pages, and the site's JSON-LD)
app.get("/locations/:franchiseId", async (c) => {
    const locations = await fetchPublicLocations(Number(c.req.param("franchiseId")));
    return c.json({ data: locations });
});

// feature-config route (catering minimums, bulk discount, food-truck pricing —
// feeds the site's lib/generated/featureConfig.ts). Public subset only: staff
// notification emails never leave the server. See lib/featureConfig.ts.
app.get("/feature-config/:franchiseId", async (c) => {
    const config = await fetchPublicFeatureConfig(Number(c.req.param("franchiseId")));
    return c.json({ data: config });
});

// add more routes for fetching info about a franchise

export default app;
