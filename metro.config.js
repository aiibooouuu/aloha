const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "@blobatar/react-native/animated") {
    return {
      filePath: path.resolve(
        __dirname,
        "node_modules/@blobatar/react-native/src/animated.tsx"
      ),
      type: "sourceFile",
    };
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
