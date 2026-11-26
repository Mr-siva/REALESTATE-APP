// Expo default config + the shared package, which lives outside this app
// (../../packages/shared). The E: drive is FAT32, so it cannot be symlinked in.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const sharedDir = path.resolve(projectRoot, '../../packages/shared');
const sharedEntry = path.join(sharedDir, 'src/index.ts');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [...(config.watchFolders ?? []), sharedDir];

const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@srinivasa/shared') return { type: 'sourceFile', filePath: sharedEntry };
  // Bare imports from the shared source (e.g. "zod") resolve from this app's node_modules.
  if (context.originModulePath.startsWith(sharedDir) && !moduleName.startsWith('.')) {
    const fromApp = { ...context, originModulePath: path.join(projectRoot, 'package.json') };
    return (defaultResolve ?? context.resolveRequest)(fromApp, moduleName, platform);
  }
  return (defaultResolve ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
