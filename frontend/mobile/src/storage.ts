import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'househub_token';
const DEVICE_KEY = 'househub_device';

export const saveToken = (token: string) => SecureStore.setItemAsync(TOKEN_KEY, token);
export const loadToken = () => SecureStore.getItemAsync(TOKEN_KEY);
export const clearToken = () => SecureStore.deleteItemAsync(TOKEN_KEY);

/** A stable per-install name, so each phone keeps its own token on the server. */
export async function getDeviceName(): Promise<string> {
  const existing = await SecureStore.getItemAsync(DEVICE_KEY);
  if (existing) return existing;

  const created = `${Platform.OS}-${Math.random().toString(36).slice(2, 8)}`;
  await SecureStore.setItemAsync(DEVICE_KEY, created);
  return created;
}