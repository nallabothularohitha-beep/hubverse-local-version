import { describe, it, expect } from 'vitest';
import DataCipher from '../utils/DataCipher';

describe('DataCipher', () => {
  it('should encrypt and decrypt a string correctly', async () => {
    const plaintext = 'John Doe';
    const encrypted = await DataCipher.encrypt(plaintext);
    
    expect(encrypted).toBeTruthy();
    expect(encrypted).not.toBe(plaintext);
    expect(encrypted.startsWith('v2:')).toBe(true);
    
    const decrypted = await DataCipher.decrypt(encrypted);
    expect(decrypted).toBe(plaintext);
  });

  it('should handle empty strings gracefully', async () => {
    expect(await DataCipher.encrypt('')).toBe('');
    expect(await DataCipher.decrypt('')).toBeFalsy();
  });

  it('should handle null/undefined gracefully', async () => {
    expect(await DataCipher.encrypt(null)).toBe('');
    expect(await DataCipher.encrypt(undefined)).toBe('');
    expect(await DataCipher.decrypt(null)).toBeFalsy();
  });

  it('should return original token for corrupted tokens (graceful fallback)', async () => {
    const corrupted = 'v2:definitely_not_a_valid_token';
    const result = await DataCipher.decrypt(corrupted);
    expect(result).toBe(corrupted);
  });

  it('should decrypt tokens without v2: prefix using localDecrypt', () => {
    const plaintext = 'legacy_data_test';
    const scrambled = btoa(Array.from(new TextEncoder().encode(plaintext)).map(b => String.fromCharCode(b ^ 0x42)).join(''));
    const decrypted = DataCipher.localDecrypt(`v2:${scrambled}`);
    expect(decrypted).toBe(plaintext);
  });

  it('should encrypt and decrypt numeric strings', async () => {
    const phone = '9876543210';
    const encrypted = await DataCipher.encrypt(phone);
    const decrypted = await DataCipher.decrypt(encrypted);
    expect(decrypted).toBe(phone);
  });

  it('should encrypt and decrypt names with special characters', async () => {
    const name = "O'Brien-Smith Jr.";
    const encrypted = await DataCipher.encrypt(name);
    const decrypted = await DataCipher.decrypt(encrypted);
    expect(decrypted).toBe(name);
  });

  it('should handle roll numbers correctly', async () => {
    const rollNo = '22071A0501';
    const encrypted = await DataCipher.encrypt(rollNo);
    const decrypted = await DataCipher.decrypt(encrypted);
    expect(decrypted).toBe(rollNo);
  });
});
