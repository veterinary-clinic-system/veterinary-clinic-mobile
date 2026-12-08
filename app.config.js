// Extends app.json.
// - `google-services.json` is gitignored, so EAS Build supplies it via the file
//   env var GOOGLE_SERVICES_JSON (`eas env:create --type file`), falling back to
//   the local file in the repo root.
// - Build-profile hardening (Expo SDK 58):
//   * `development` (and unset local dev): keeps expo-dev-client, network
//     inspector, and all default ABIs (including x86_64 for emulators).
//   * `preview` / `production-apk`: strips expo-dev-client/launcher/menu, turns
//     off EX_DEV_CLIENT_NETWORK_INSPECTOR, restricts ABI to `arm64-v8a`, and
//     enables `useLegacyPackaging` + `enableBundleCompression` so direct-install
//     APKs stay < 50 MB.
//   * `production` (Play Store AAB): strips expo-dev-client/launcher/menu, turns
//     off EX_DEV_CLIENT_NETWORK_INSPECTOR, targets ARM physical ABIs only
//     (`armeabi-v7a`, `arm64-v8a`), and keeps `useLegacyPackaging: false` for
//     Google Play App Bundle delivery and 16 KB page-size alignment.

// Mặc định là bản phát hành APK (KHÔNG có expo-dev-client). Trước đây mặc định là
// `development`, nên một lần `expo prebuild` / build Gradle cục bộ quên đặt biến môi trường
// đã sinh ra APK "Development Build" (đòi Metro localhost:8081, debuggable, cleartext) gửi
// cho tester. Muốn bản phát triển thì phải chọn rõ: `npm run android` (APP_BUILD_PROFILE=development).
function resolveBuildProfile() {
  return process.env.EAS_BUILD_PROFILE || process.env.APP_BUILD_PROFILE || 'production-apk';
}

function withProfileBuildProperties(plugins, { isDevProfile, isApkReleaseProfile }) {
  const androidProfileOverrides = isDevProfile
    ? {
        networkInspector: true,
      }
    : isApkReleaseProfile
      ? {
          networkInspector: false,
          usesCleartextTraffic: false,
          useLegacyPackaging: true,
          enableBundleCompression: true,
          buildArchs: ['arm64-v8a'],
        }
      : {
          networkInspector: false,
          usesCleartextTraffic: false,
          useLegacyPackaging: false,
          buildArchs: ['armeabi-v7a', 'arm64-v8a'],
        };

  const iosProfileOverrides = {
    networkInspector: isDevProfile,
  };

  let updatedBuildProperties = false;
  const nextPlugins = (plugins ?? []).map((entry) => {
    const pluginName = Array.isArray(entry) ? entry[0] : entry;
    if (pluginName !== 'expo-build-properties') {
      return entry;
    }
    updatedBuildProperties = true;
    const baseOptions = Array.isArray(entry) && entry[1] ? entry[1] : {};
    return [
      'expo-build-properties',
      {
        ...baseOptions,
        android: {
          ...baseOptions.android,
          ...androidProfileOverrides,
        },
        ios: {
          ...baseOptions.ios,
          ...iosProfileOverrides,
        },
      },
    ];
  });

  if (!updatedBuildProperties) {
    nextPlugins.push([
      'expo-build-properties',
      {
        android: androidProfileOverrides,
        ios: iosProfileOverrides,
      },
    ]);
  }

  nextPlugins.push(['./plugins/withExcludeDevClient', { enabled: !isDevProfile }]);

  return nextPlugins;
}

module.exports = ({ config }) => {
  const buildProfile = resolveBuildProfile();
  const isDevProfile = buildProfile === 'development';
  const isApkReleaseProfile = buildProfile === 'preview' || buildProfile === 'production-apk';

  return {
    ...config,
    android: {
      ...config.android,
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    },
    plugins: withProfileBuildProperties(config.plugins, {
      isDevProfile,
      isApkReleaseProfile,
    }),
  };
};
