import * as SecureStore from 'expo-secure-store';

const CHUNK_SIZE = 1800;

/**
 * Chunked Expo SecureStore adapter for Supabase Auth sessions.
 * Android Keystore-backed SecureStore has a ~2048-byte limit per key,
 * so larger JWT payloads are split cleanly into numbered chunks.
 */
export const secureStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    const countStr = await SecureStore.getItemAsync(`${key}.__chunks`);
    if (!countStr) {
      return SecureStore.getItemAsync(key);
    }
    const count = Number.parseInt(countStr, 10);
    if (!Number.isFinite(count) || count <= 0) {
      return null;
    }
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(`${key}.__chunk_${i}`);
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },

  async setItem(key: string, value: string): Promise<void> {
    await this.removeItem(key);
    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }
    const chunks: string[] = [];
    for (let i = 0; i < value.length; i += CHUNK_SIZE) {
      chunks.push(value.slice(i, i + CHUNK_SIZE));
    }
    await SecureStore.setItemAsync(`${key}.__chunks`, String(chunks.length));
    for (let i = 0; i < chunks.length; i++) {
      await SecureStore.setItemAsync(`${key}.__chunk_${i}`, chunks[i] ?? '');
    }
  },

  async removeItem(key: string): Promise<void> {
    const countStr = await SecureStore.getItemAsync(`${key}.__chunks`);
    if (countStr) {
      const count = Number.parseInt(countStr, 10);
      if (Number.isFinite(count) && count > 0) {
        for (let i = 0; i < count; i++) {
          await SecureStore.deleteItemAsync(`${key}.__chunk_${i}`);
        }
      }
      await SecureStore.deleteItemAsync(`${key}.__chunks`);
    }
    await SecureStore.deleteItemAsync(key);
  },
};
