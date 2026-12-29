const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);

// SQLite's web worker needs WebAssembly and a cross-origin isolated context.
if (!config.resolver.assetExts.includes('wasm')) config.resolver.assetExts.push('wasm');
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const next = enhance ? enhance(middleware, server) : middleware;
  return (req, res, done) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    return next(req, res, done);
  };
};
module.exports = config;
