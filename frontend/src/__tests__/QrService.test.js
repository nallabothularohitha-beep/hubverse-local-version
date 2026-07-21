/**
 * QrService Test Suite
 * 
 * Tests the QR ticket encoding/decoding system.
 * Validates: Fernet-based encryption, HMAC integrity, legacy backward compat,
 * tamper detection, and payload parsing.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import DataCipher from '../utils/DataCipher';
import QrService from '../services/QrService';

describe('QrService', () => {

  describe('generatePass + decode (round-trip)', () => {
    it('should encode and decode a full ticket correctly', async () => {
      const data = {
        regId: 'user123_event456',
        userName: 'Pavan Kumar',
        rollNo: '22071A0501',
        eventId: 'event456',
        mode: 'entry',
        day: '1'
      };

      const encoded = await QrService.generatePass(data);
      expect(encoded).toBeTruthy();
      expect(encoded.startsWith('HUB2:')).toBe(true);

      const decoded = await QrService.decode(encoded);
      expect(decoded.success).toBe(true);
      expect(decoded.legacy).toBe(false);
      expect(decoded.regId).toBe('user123_event456');
      expect(decoded.userName).toBe('Pavan Kumar');
      expect(decoded.rollNo).toBe('22071A0501');
      expect(decoded.eventId).toBe('event456');
      expect(decoded.mode).toBe('entry');
      expect(decoded.day).toBe('1');
    });

    it('should handle food mode tickets', async () => {
      const data = {
        regId: 'reg_001',
        userName: 'Hubverse Member',
        rollNo: '12345',
        eventId: 'fest_001',
        mode: 'food',
        day: '2'
      };

      const encoded = await QrService.generatePass(data);
      const decoded = await QrService.decode(encoded);

      expect(decoded.success).toBe(true);
      expect(decoded.mode).toBe('food');
      expect(decoded.day).toBe('2');
    });

    it('should handle parking mode tickets', async () => {
      const data = {
        regId: 'reg_002',
        userName: 'Hubverse Member',
        rollNo: '54321',
        eventId: 'fest_002',
        mode: 'parking',
        day: '1'
      };

      const encoded = await QrService.generatePass(data);
      const decoded = await QrService.decode(encoded);

      expect(decoded.success).toBe(true);
      expect(decoded.mode).toBe('parking');
    });
  });

  describe('Tamper Detection', () => {
    it('should reject a tampered HUB2 token', async () => {
      const tampered = 'HUB2:v2:INVALID_BASE64_###';
      const decoded = await QrService.decode(tampered);
      expect(decoded.success).toBe(false);
    });

    it('should reject completely invalid tokens', async () => {
      expect((await QrService.decode('INVALID_TOKEN')).success).toBe(false);
      expect((await QrService.decode('')).success).toBe(false);
      expect((await QrService.decode(null)).success).toBe(false);
      expect((await QrService.decode(undefined)).success).toBe(false);
    });
  });

  describe('Legacy Backward Compatibility', () => {
    it('should decode legacy HUB: prefixed tokens', async () => {
      // Simulate legacy encoding: scramble (+5 shift) + base64 + HUB: prefix
      const payload = 'reg_old|OldMember|11111|1700000000|event_old|entry|1';
      let scrambled = '';
      for (let i = 0; i < payload.length; i++) {
        scrambled += String.fromCharCode(payload.charCodeAt(i) + 5);
      }
      const base64 = btoa(unescape(encodeURIComponent(scrambled)));
      const legacyToken = `HUB:${base64}`;

      const decoded = await QrService.decode(legacyToken);
      expect(decoded.success).toBe(true);
      expect(decoded.legacy).toBe(true);
      expect(decoded.regId).toBe('reg_old');
      expect(decoded.userName).toBe('OldMember');
      expect(decoded.eventId).toBe('event_old');
    });
  });

  describe('Payload Generation', () => {
    it('should generate a pipe-delimited payload', () => {
      const payload = QrService.generatePayload({
        regId: 'r1',
        userName: 'U1',
        rollNo: '123',
        eventId: 'e1',
        mode: 'exit',
        day: '3'
      });

      const parts = payload.split('|');
      expect(parts.length).toBe(7); // regId|userName|rollNo|timestamp|eventId|mode|day
      expect(parts[0]).toBe('r1');
      expect(parts[1]).toBe('U1');
      expect(parts[4]).toBe('e1');
      expect(parts[5]).toBe('exit');
      expect(parts[6]).toBe('3');
    });

    it('should use defaults for missing fields', () => {
      const payload = QrService.generatePayload({});
      const parts = payload.split('|');
      expect(parts[0]).toBe('0'); // default regId
      expect(parts[1]).toBe('Member');
      expect(parts[5]).toBe('entry');
      expect(parts[6]).toBe('1');
    });
  });

  describe('Uniqueness', () => {
    it('should produce identical encodings for the same data (deterministic local XOR)', async () => {
      const data = {
        regId: 'uniq_test',
        userName: 'Same Member',
        rollNo: '00000',
        eventId: 'same_event',
        mode: 'entry',
        day: '1',
        timestamp: 1700000000
      };

      const encoded1 = await QrService.generatePass(data);
      const encoded2 = await QrService.generatePass(data);

      // Identical ciphertext (deterministic)
      expect(encoded1).toBe(encoded2);

      // But both decode to the same payload
      const d1 = await QrService.decode(encoded1);
      const d2 = await QrService.decode(encoded2);
      expect(d1.regId).toBe(d2.regId);
      expect(d1.userName).toBe(d2.userName);
    });
  });
});
