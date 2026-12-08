#!/usr/bin/env node
// Chặn việc gửi nhầm bản Development Build cho tester: APK phải KHÔNG chứa expo-dev-launcher /
// expo-dev-menu / localhost:8081 và không được ở chế độ debuggable.
// Dùng: node scripts/verify-apk.js [đường-dẫn.apk]
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const apkPath = path.resolve(
  process.argv[2] ||
    path.join(__dirname, '..', 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'),
);
if (!fs.existsSync(apkPath)) {
  console.error(`Không tìm thấy APK: ${apkPath}`);
  process.exit(1);
}

// Đọc danh sách file trong APK (định dạng ZIP) từ Central Directory.
const buf = fs.readFileSync(apkPath);
const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
if (eocd < 0) {
  console.error('File không phải APK/ZIP hợp lệ');
  process.exit(1);
}
const count = buf.readUInt16LE(eocd + 10);
let offset = buf.readUInt32LE(eocd + 16);
const entries = [];
for (let i = 0; i < count; i += 1) {
  const method = buf.readUInt16LE(offset + 10);
  const compSize = buf.readUInt32LE(offset + 20);
  const nameLen = buf.readUInt16LE(offset + 28);
  const extraLen = buf.readUInt16LE(offset + 30);
  const commentLen = buf.readUInt16LE(offset + 32);
  const localOffset = buf.readUInt32LE(offset + 42);
  const name = buf.toString('utf8', offset + 46, offset + 46 + nameLen);
  entries.push({ name, method, compSize, localOffset });
  offset += 46 + nameLen + extraLen + commentLen;
}

function read(entry) {
  const lnameLen = buf.readUInt16LE(entry.localOffset + 26);
  const lextraLen = buf.readUInt16LE(entry.localOffset + 28);
  const start = entry.localOffset + 30 + lnameLen + lextraLen;
  const data = buf.subarray(start, start + entry.compSize);
  return entry.method === 8 ? zlib.inflateRawSync(data) : data;
}

const problems = [];
const abis = new Set(entries.filter((e) => e.name.startsWith('lib/')).map((e) => e.name.split('/')[1]));
const needles = ['expo.modules.devlauncher', 'expo.modules.devmenu', 'DevLauncherActivity', 'localhost:8081'];
for (const entry of entries) {
  if (!/^classes\d*\.dex$|^assets\/index\.android\.bundle$/.test(entry.name)) continue;
  const text = read(entry).toString('latin1');
  for (const needle of needles) {
    if (text.includes(needle)) problems.push(`${entry.name} chứa "${needle}" (bản dev-client)`);
  }
}
const manifest = entries.find((e) => e.name === 'AndroidManifest.xml');
if (manifest) {
  // Manifest nhị phân lưu chuỗi UTF-16: chỉ cần biết thuộc tính có mặt hay không.
  const m = read(manifest).toString('utf16le');
  if (m.includes('debuggable')) problems.push('AndroidManifest có android:debuggable');
}

console.log(`APK: ${apkPath} (${(buf.length / 1024 / 1024).toFixed(1)} MB)`);
console.log(`ABI: ${[...abis].join(', ') || '(không có thư viện native)'}`);
if (problems.length > 0) {
  console.error('\n❌ APK KHÔNG đạt chuẩn phát hành:\n- ' + problems.join('\n- '));
  console.error('Build lại bằng: npm run build:apk  (hoặc npm run build:apk:eas)');
  process.exit(2);
}
console.log('✅ APK đạt chuẩn phát hành (không dev-client, không debuggable).');
