const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite's web build is wa-sqlite compiled to WebAssembly, and Metro does
// not treat .wasm as an asset by default. Without this the web bundle fails to
// resolve `./wa-sqlite/wa-sqlite.wasm`. Native builds are unaffected.
config.resolver.assetExts.push('wasm');

module.exports = config;
