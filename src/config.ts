// Android emulator reaches the host machine at 10.0.2.2; a real phone needs the
// host's LAN IP, set through EXPO_PUBLIC_API_BASE_URL in .env.local.
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:3010/api/v1';

// The preview/production API sits behind an ngrok static domain. ngrok's free
// plan can answer with a "visit site" HTML page instead of the API; this header
// skips it. Other hosts ignore it.
export const API_EXTRA_HEADERS = { 'ngrok-skip-browser-warning': '1' };
