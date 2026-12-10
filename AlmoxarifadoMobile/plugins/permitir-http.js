const { withAndroidManifest } = require("expo/config-plugins");

// A API local usa HTTP, que o Android bloqueia por padrão no APK.
module.exports = (config) =>
  withAndroidManifest(config, (configuracao) => {
    configuracao.modResults.manifest.application[0].$[
      "android:usesCleartextTraffic"
    ] = "true";

    return configuracao;
  });
