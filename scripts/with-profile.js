#!/usr/bin/env node
// Chạy một lệnh với APP_BUILD_PROFILE đã đặt (chạy được cả trên Windows, không cần cross-env).
// Dùng: node scripts/with-profile.js <profile> <lệnh> [tham số...]
const { spawnSync } = require('child_process');

const [profile, command, ...args] = process.argv.slice(2);
if (!profile || !command) {
  console.error('Dùng: node scripts/with-profile.js <profile> <lệnh> [tham số...]');
  process.exit(1);
}
const result = spawnSync(command === 'expo' ? 'npx' : command, command === 'expo' ? ['expo', ...args] : args, {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, APP_BUILD_PROFILE: profile },
});
process.exit(result.status ?? 1);
