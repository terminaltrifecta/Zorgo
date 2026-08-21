import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default defineCloudflareConfig({
	// Without this the cache defaults to "dummy": every prerendered page is a
	// miss, and `dynamicParams = false` turns that miss into a 404. The menu is
	// rebuilt from the prebuilt data on every deploy, so a read-only cache
	// served from Workers assets is enough — swap to r2IncrementalCache if a
	// site ever needs ISR.
	incrementalCache: staticAssetsIncrementalCache,
});
