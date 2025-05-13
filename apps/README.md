In order to embed a next.js app into our Turborepo, you must modify the following configuration files:

*REMOVE* package-lock.json

# package.json

"dependencies": {
    "@zorgo/ui": "workspace:*",
    "@zorgo/utils": "workspace:*",
    ...

"devDependencies": {
    "@zorgo/typescript-config": "workspace:*",
    "@zorgo/eslint-config": "workspace:*",
    ...
  
# tsconfig.json

{
  // Extend the base config from your shared package
  "extends": "@zorgo/typescript-config/nextjs.json",
  ...

