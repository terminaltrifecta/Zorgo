// next.config.ts points images.loaderFile here. The implementation lives in the
// package so a @zorgo/next bump can change the variant ladder without every site
// editing this file; Next only requires that it default-export a loader.
export { default } from "@zorgo/next/images";
