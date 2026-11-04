const { withAndroidManifest } = require('expo/config-plugins');

const MAIN_ACTIVITY = '.MainActivity';
const REQUIRED_CONFIG_CHANGES = ['fontScale', 'density'];

const withFontScaleConfigChanges = (config) =>
  withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    const activities = application?.activity ?? [];

    for (const activity of activities) {
      if (activity.$['android:name'] !== MAIN_ACTIVITY) continue;

      const current = (activity.$['android:configChanges'] ?? '').split('|').filter(Boolean);
      const merged = [...new Set([...current, ...REQUIRED_CONFIG_CHANGES])];
      activity.$['android:configChanges'] = merged.join('|');
    }

    return config;
  });

module.exports = withFontScaleConfigChanges;
