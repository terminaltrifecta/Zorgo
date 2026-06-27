const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

const otherApps = ['zorgo_pos', 'zorgo_kiosk', 'zorgo_app', 'web', 'docs', 'zorgo_site', 'zorgo_backend'];
const blockListEntries = otherApps.map(
  (appDir) =>
    new RegExp(
      `^${path.resolve(workspaceRoot, `apps/${appDir}`).replace(/[/\\]/g, '[/\\\\]')}[/\\\\].*`
    )
);

const existingBlockList = Array.isArray(config.resolver.blockList)
  ? config.resolver.blockList
  : config.resolver.blockList
    ? [config.resolver.blockList]
    : [];

config.resolver.blockList = [...existingBlockList, ...blockListEntries];

module.exports = withNativeWind(config, { input: './src/global.css' });
