#!/usr/bin/env node
// Build APK phát hành cục bộ để gửi tester: prebuild sạch với profile production-apk
// (gỡ expo-dev-client/launcher/menu, tắt cleartext, chỉ arm64-v8a) rồi `assembleRelease`
// (debuggable=false). Cuối cùng tự kiểm tra APK bằng scripts/verify-apk.js.
// Bản phát hành chính thức (ký bằng keystore release) nên build qua EAS: npm run build:apk:eas
const { spawnSync } = require('child_process');
const path = require('path');

const root = path.resolve(__dirname, '..');
const env = { ...process.env, APP_BUILD_PROFILE: 'production-apk', NODE_ENV: 'production' };
const isWin = process.platform === 'win32';

function run(cmd, args, cwd = root) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, env, stdio: 'inherit', shell: isWin });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

// Bản phát hành tắt cleartext (http) nên phải trỏ tới API https thật; mặc định trong
// src/config.ts là http://10.0.2.2 (emulator) sẽ không gọi được.
const apiUrl = (env.EXPO_PUBLIC_API_BASE_URL || '').trim();
if (!/^https:\/\//i.test(apiUrl)) {
  console.error(
    'Thiếu EXPO_PUBLIC_API_BASE_URL dạng https (vd. https://<máy-chủ>/api/v1).\n' +
      'PowerShell: $env:EXPO_PUBLIC_API_BASE_URL="https://<máy-chủ>/api/v1"; npm run build:apk',
  );
  process.exit(1);
}

run('npx', ['expo', 'prebuild', '--platform', 'android', '--clean', '--no-install']);
run(isWin ? 'gradlew.bat' : './gradlew', ['assembleRelease'], path.join(root, 'android'));

const apk = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
run('node', [path.join(__dirname, 'verify-apk.js'), apk]);
console.log(`\nAPK phát hành: ${apk}`);
