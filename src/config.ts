// Android emulator reaches the host machine at 10.0.2.2; a real phone needs the
// host's LAN IP, set through EXPO_PUBLIC_API_BASE_URL in .env.local.
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, '') || 'http://10.0.2.2:3010/api/v1';

// Máy chủ Socket.IO (nhắn tin, tín hiệu gọi điện). Mặc định là origin của API (CloudFront phục
// vụ /socket.io ở gốc domain). Đặt EXPO_PUBLIC_SOCKET_URL / EXPO_PUBLIC_SOCKET_PATH khi hạ tầng
// tách socket ra domain hoặc đường dẫn khác - không phải phát hành lại bản native.
export const SOCKET_SERVER_URL =
  process.env.EXPO_PUBLIC_SOCKET_URL?.trim().replace(/\/+$/, '') || new URL(API_BASE_URL).origin;
export const SOCKET_PATH = process.env.EXPO_PUBLIC_SOCKET_PATH?.trim() || '/socket.io';

// The preview/production API sits behind an ngrok static domain. ngrok's free
// plan can answer with a "visit site" HTML page instead of the API; this header
// skips it. Other hosts ignore it.
export const API_EXTRA_HEADERS = { 'ngrok-skip-browser-warning': '1' };
