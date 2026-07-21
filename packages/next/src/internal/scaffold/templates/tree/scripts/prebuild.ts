// The prebuild pipeline lives in @zorgo/next/server so package updates fix every
// site at once. Keep this a thin wrapper — do not inline logic or read env here
// (runPrebuild loads .env itself). See @zorgo/next/server#runPrebuild.
import { runPrebuild } from "@zorgo/next/server";

runPrebuild().catch((err: unknown) => {
	console.error(err);
	process.exit(1);
});
