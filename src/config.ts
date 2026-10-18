// Android emulator reaches the host machine at 10.0.2.2; a real phone needs the
// host's LAN IP, set through EXPO_PUBLIC_API_BASE_URL in .env.local.
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:3010/api/v1';
