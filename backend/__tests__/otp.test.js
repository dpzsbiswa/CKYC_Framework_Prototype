import { describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import { PrismaClient } from '@prisma/client';
import { createAndSendOtp, verifyOtp } from '../src/utils/otp.js';
import { hashOtp } from '../src/utils/crypto.js';

const prisma = new PrismaClient();

describe('OTP functionality', () => {
  const testEmail = 'test@example.com';

  beforeEach(async () => {
    // Clean up any existing OTPs
    await prisma.otpCode.deleteMany({
      where: { email: testEmail },
    });
  });

  afterEach(async () => {
    // Clean up
    await prisma.otpCode.deleteMany({
      where: { email: testEmail },
    });
  });

  test('should create and send OTP', async () => {
    const result = await createAndSendOtp(testEmail, 'REGISTER');
    
    expect(result).toHaveProperty('code');
    expect(result).toHaveProperty('expiresAt');
    expect(result.code).toHaveLength(6);
    expect(typeof result.code).toBe('string');
  });

  test('should verify valid OTP', async () => {
    const { code } = await createAndSendOtp(testEmail, 'REGISTER');
    const verification = await verifyOtp(testEmail, code, 'REGISTER');

    expect(verification.valid).toBe(true);
  });

  test('should reject invalid OTP', async () => {
    await createAndSendOtp(testEmail, 'REGISTER');
    const verification = await verifyOtp(testEmail, '000000', 'REGISTER');

    expect(verification.valid).toBe(false);
    expect(verification.reason).toBe('Invalid OTP code');
  });

  test('should reject expired OTP', async () => {
    // Create OTP and manually expire it
    const { code } = await createAndSendOtp(testEmail, 'REGISTER');
    
    // Manually set expiry to past
    await prisma.otpCode.updateMany({
      where: { email: testEmail, purpose: 'REGISTER' },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const verification = await verifyOtp(testEmail, code, 'REGISTER');
    expect(verification.valid).toBe(false);
    expect(verification.reason).toBe('OTP expired');
  });

  test('should enforce max attempts', async () => {
    const { code } = await createAndSendOtp(testEmail, 'REGISTER');
    
    // Fail 5 times
    for (let i = 0; i < 5; i++) {
      await verifyOtp(testEmail, '000000', 'REGISTER');
    }

    // Now try with correct code
    const verification = await verifyOtp(testEmail, code, 'REGISTER');
    expect(verification.valid).toBe(false);
    expect(verification.reason).toBe('Maximum attempts exceeded');
  });
});
