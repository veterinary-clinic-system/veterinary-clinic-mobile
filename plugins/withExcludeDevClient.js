// Expo SDK 58 config plugin: strips expo-dev-client / expo-dev-launcher /
// expo-dev-menu from non-development builds (preview, production, production-apk)
// while keeping development builds untouched.
//
// 1. Pre-registers run-once plugin history entries for the dev-client auto-plugins
//    so @expo/prebuild-config skips them during prebuild/introspect (no exp+...
//    URL scheme, no iOS Bonjour/LocalNetwork dev keys).
// 2. Removes any stale generated dev-client URL scheme (`exp+<slug>`) from
//    AndroidManifest.xml (and iOS Info.plist) when prebuilding over an existing
//    local native directory without `--clean`.
// 3. Configures Expo autolinking exclusion in android/settings.gradle and
//    ios/Podfile so dev-client native subprojects and Gradle plugins are not
//    compiled or linked into release artifacts.
const {
  createRunOncePlugin,
  withAndroidManifest,
  withInfoPlist,
  withPodfile,
  withSettingsGradle,
} = require('expo/config-plugins');

const DEV_CLIENT_AUTO_PLUGINS = [
  'expo-dev-client',
  'expo-dev-launcher',
  'expo-dev-menu',
];

const DEV_CLIENT_AUTOLINKING_PACKAGES = [
  'expo-dev-client',
  'expo-dev-launcher',
  'expo-dev-menu',
  'expo-dev-menu-interface',
];

const BEGIN_TAG = '@generated begin exclude-dev-client-autolinking - expo prebuild (DO NOT MODIFY)';
const END_TAG = '@generated end exclude-dev-client-autolinking';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getGeneratedDevClientScheme(slug) {
  if (!slug || typeof slug !== 'string') {
    return null;
  }
  const normalized = slug.replace(/[^A-Za-z0-9+\-.]/g, '').toLowerCase();
  return normalized ? `exp+${normalized}` : null;
}

function removeAndroidDevClientScheme(androidManifest, scheme) {
  if (!scheme || !Array.isArray(androidManifest?.manifest?.application)) {
    return androidManifest;
  }
  for (const application of androidManifest.manifest.application) {
    for (const activity of application.activity ?? []) {
      for (const intentFilter of activity['intent-filter'] ?? []) {
        if (Array.isArray(intentFilter.data)) {
          intentFilter.data = intentFilter.data.filter(
            (entry) => entry?.$?.['android:scheme'] !== scheme
          );
        }
      }
    }
  }
  return androidManifest;
}

function removeIosDevClientScheme(infoPlist, scheme) {
  if (!scheme || !Array.isArray(infoPlist?.CFBundleURLTypes)) {
    return infoPlist;
  }
  infoPlist.CFBundleURLTypes = infoPlist.CFBundleURLTypes.map((urlType) => {
    if (!Array.isArray(urlType?.CFBundleURLSchemes)) {
      return urlType;
    }
    return {
      ...urlType,
      CFBundleURLSchemes: urlType.CFBundleURLSchemes.filter((s) => s !== scheme),
    };
  }).filter(
    (urlType) => !Array.isArray(urlType?.CFBundleURLSchemes) || urlType.CFBundleURLSchemes.length > 0
  );
  return infoPlist;
}

function updateAndroidSettingsGradle(contents, enabled) {
  const purgeRegex = new RegExp(
    `^[ \\t]*// ${escapeRegExp(BEGIN_TAG)}\\r?\\n[\\s\\S]*?^[ \\t]*// ${escapeRegExp(END_TAG)}\\r?\\n?`,
    'gm'
  );
  const cleaned = contents.replace(purgeRegex, '');

  if (!enabled) {
    return cleaned;
  }

  const useExpoModulesRegex = /^([ \t]*)expoAutolinking\.useExpoModules\(\)/m;
  if (!useExpoModulesRegex.test(cleaned)) {
    throw new Error(
      'withExcludeDevClient: could not find expoAutolinking.useExpoModules() in android/settings.gradle'
    );
  }

  const packageList = DEV_CLIENT_AUTOLINKING_PACKAGES.map((name) => `'${name}'`).join(', ');
  return cleaned.replace(
    useExpoModulesRegex,
    (_, indent) =>
      [
        `${indent}// ${BEGIN_TAG}`,
        `${indent}expoAutolinking.exclude = [${packageList}]`,
        `${indent}// ${END_TAG}`,
        `${indent}expoAutolinking.useExpoModules()`,
      ].join('\n')
  );
}

function updateIosPodfile(contents, enabled) {
  const restoreRegex = new RegExp(
    `^([ \\t]*)# ${escapeRegExp(BEGIN_TAG)}\\r?\\n[\\s\\S]*?^[ \\t]*# ${escapeRegExp(END_TAG)}`,
    'gm'
  );
  const cleaned = contents.replace(restoreRegex, '$1use_expo_modules!');

  if (!enabled) {
    return cleaned;
  }

  const useExpoModulesRegex = /^([ \t]*)use_expo_modules![ \t]*$/m;
  if (!useExpoModulesRegex.test(cleaned)) {
    return cleaned;
  }

  const packageList = DEV_CLIENT_AUTOLINKING_PACKAGES.map((name) => `'${name}'`).join(', ');
  return cleaned.replace(
    useExpoModulesRegex,
    (_, indent) =>
      [
        `${indent}# ${BEGIN_TAG}`,
        `${indent}use_expo_modules!(exclude: [${packageList}])`,
        `${indent}# ${END_TAG}`,
      ].join('\n')
  );
}

function withExcludeDevClient(config, options = {}) {
  const enabled = Boolean(options.enabled);

  if (enabled) {
    for (const pluginName of DEV_CLIENT_AUTO_PLUGINS) {
      config = createRunOncePlugin((cfg) => cfg, pluginName, '0.0.0')(config);
    }

    const generatedScheme = getGeneratedDevClientScheme(config.slug);
    if (generatedScheme) {
      config = withAndroidManifest(config, (modConfig) => {
        modConfig.modResults = removeAndroidDevClientScheme(modConfig.modResults, generatedScheme);
        return modConfig;
      });
      config = withInfoPlist(config, (modConfig) => {
        modConfig.modResults = removeIosDevClientScheme(modConfig.modResults, generatedScheme);
        return modConfig;
      });
    }
  }

  config = withSettingsGradle(config, (modConfig) => {
    if (modConfig.modResults.language !== 'groovy') {
      throw new Error(
        `withExcludeDevClient: unsupported settings.gradle language "${modConfig.modResults.language}"`
      );
    }
    modConfig.modResults.contents = updateAndroidSettingsGradle(
      modConfig.modResults.contents,
      enabled
    );
    return modConfig;
  });

  config = withPodfile(config, (modConfig) => {
    modConfig.modResults.contents = updateIosPodfile(modConfig.modResults.contents, enabled);
    return modConfig;
  });

  return config;
}

module.exports = withExcludeDevClient;
module.exports.DEV_CLIENT_AUTO_PLUGINS = DEV_CLIENT_AUTO_PLUGINS;
module.exports.DEV_CLIENT_AUTOLINKING_PACKAGES = DEV_CLIENT_AUTOLINKING_PACKAGES;
module.exports.updateAndroidSettingsGradle = updateAndroidSettingsGradle;
module.exports.updateIosPodfile = updateIosPodfile;
