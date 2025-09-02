module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["module:metro-react-native-babel-preset"], // preset estándar RN
    plugins: [
      "react-native-reanimated/plugin",
      ["react-native-worklets-core/plugin"],
    ],
  };
};
