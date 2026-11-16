import { randomUUID } from "node:crypto";
import { open, readFile, rename, unlink } from "node:fs/promises";
import type { SafeStorage } from "electron";

export class EncryptedTokenStore {
  constructor(
    private readonly filePath: string,
    private readonly safeStorage: SafeStorage,
  ) {}

  async isEncryptionAvailable(): Promise<boolean> {
    if (typeof this.safeStorage.isAsyncEncryptionAvailable === "function") {
      return this.safeStorage.isAsyncEncryptionAvailable();
    }

    return this.safeStorage.isEncryptionAvailable();
  }

  async load(): Promise<string | null> {
    if (!(await this.isEncryptionAvailable())) {
      return null;
    }

    let encrypted: Buffer;
    try {
      encrypted = await readFile(this.filePath);
    } catch (error) {
      if (isMissingFile(error)) {
        return null;
      }
      throw error;
    }

    try {
      const token =
        typeof this.safeStorage.decryptStringAsync === "function"
          ? (await this.safeStorage.decryptStringAsync(encrypted)).result
          : this.safeStorage.decryptString(encrypted);
      return token.length > 0 ? token : null;
    } catch {
      await this.clear();
      return null;
    }
  }

  async save(token: string): Promise<void> {
    if (!(await this.isEncryptionAvailable())) {
      throw new Error("Secure storage is unavailable.");
    }

    const encrypted =
      typeof this.safeStorage.encryptStringAsync === "function"
        ? await this.safeStorage.encryptStringAsync(token)
        : this.safeStorage.encryptString(token);
    const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
    let file: Awaited<ReturnType<typeof open>> | undefined;

    try {
      file = await open(temporaryPath, "wx", 0o600);
      await file.writeFile(encrypted);
      await file.sync();
      await file.close();
      file = undefined;
      await rename(temporaryPath, this.filePath);
    } catch (error) {
      if (file) {
        await file.close().catch(() => undefined);
      }
      await unlink(temporaryPath).catch((cleanupError: unknown) => {
        if (!isMissingFile(cleanupError)) {
          throw cleanupError;
        }
      });
      throw error;
    }
  }

  async clear(): Promise<void> {
    try {
      await unlink(this.filePath);
    } catch (error) {
      if (!isMissingFile(error)) {
        throw error;
      }
    }
  }
}

function isMissingFile(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}
