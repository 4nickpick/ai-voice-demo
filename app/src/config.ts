export const SERVER_URL = (process.env.EXPO_PUBLIC_SERVER_URL ?? 'http://10.0.2.2:8080').replace(/\/+$/, '');
export const AUTH_TOKEN = process.env.EXPO_PUBLIC_AUTH_TOKEN ?? '';
