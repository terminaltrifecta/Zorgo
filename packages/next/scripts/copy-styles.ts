import { cpSync, mkdirSync } from "fs";
import { join } from "path";

const root = join(__dirname, "..");
const dist = join(root, "dist");
const premadesSrc = join(root, "src", "internal", "premades");
const premadesDest = join(dist, "premades");

mkdirSync(dist, { recursive: true });
cpSync(join(root, "src", "styles.css"), join(dist, "styles.css"));
mkdirSync(premadesDest, { recursive: true });
cpSync(premadesSrc, premadesDest, { recursive: true });

console.log("Copied styles.css and premades/ into dist/");
