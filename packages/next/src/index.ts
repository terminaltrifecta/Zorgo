// public api being exported
import { usePathname } from "next/navigation";
import { setZorgoBoot, setZorgoPathnameHook } from "@zorgo/universal/hooks/hooks";
import { ensureZorgoStarted } from "./internal/boot";

// mount zustand stores. being that we're mounting at such a high level in
// the package, usage of the package anywhere in the website (even before 
// first hook call) will register stores
setZorgoBoot(ensureZorgoStarted);
setZorgoPathnameHook(usePathname);

// provide devs access to form building blocks + hooks
export * from "@zorgo/universal/hooks/hooks"
export * from "@zorgo/universal/components/Form"

// idk how to handle interfaces
export type { Menu } from "../../zorgo/universal/utils/menuUtils";