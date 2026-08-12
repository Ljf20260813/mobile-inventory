const { withAndroidManifest } = require('@expo/config-plugins');

module.exports = function withAndroidCleartextTraffic(config) {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults;
    const application = androidManifest.manifest.application[0];
    
    // 添加 usesCleartextTraffic 属性
    application.$['android:usesCleartextTraffic'] = 'true';
    
    return config;
  });
};