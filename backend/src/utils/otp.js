import crypto from 'crypto';
import { prisma } from '../lib/prisma.js';
import { hashOtp } from './crypto.js';
import { sendOtpEmail } from './email.js';
import { logAudit } from './audit.js';

/**
 * Generate 6-digit OTP
 */
export function generateOtp() {
  return crypto.randomInt(100000, 999999).toString();
}

/**
 * Create and send OTP
 */
export async function createAndSendOtp(email, purpose, actorUserId = null) {
  const code = generateOtp();
  const codeHash = hashOtp(code);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

  // Invalidate any existing OTPs for this email and purpose
  await prisma.otpCode.updateMany({
    where: {
      email,
      purpose,
      verifiedAt: null,
    },
    data: {
      verifiedAt: new Date(), // Mark as used
    },
  });

  // Create new OTP
  await prisma.otpCode.create({
    data: {
      email,
      codeHash,
      purpose,
      expiresAt,
      attempts: 0,
    },
  });

  // Send email
  await sendOtpEmail(email, code, purpose);

  // Log audit
  await logAudit({
    actorUserId,
    action: 'OTP_SENT',
    entityType: 'OTP',
    metadata: { email, purpose },
  });

  return { code, expiresAt };
}

/**
 * Verify OTP
 */
export async function verifyOtp(email, code, purpose, actorUserId = null) {
  const codeHash = hashOtp(code);

  const otpRecord = await prisma.otpCode.findFirst({
    where: {
      email,
      purpose,
      verifiedAt: null,
    },
    orderBy: {
      expiresAt: 'desc',
    },
  });

  if (!otpRecord) {
    await logAudit({
      actorUserId,
      action: 'OTP_VERIFY_FAILED',
      entityType: 'OTP',
      metadata: { email, purpose, reason: 'no_active_otp' },
    });
    return { valid: false, reason: 'No active OTP found' };
  }

  // Check expiry
  if (new Date() > otpRecord.expiresAt) {
    await logAudit({
      actorUserId,
      action: 'OTP_VERIFY_FAILED',
      entityType: 'OTP',
      metadata: { email, purpose, reason: 'expired' },
    });
    return { valid: false, reason: 'OTP expired' };
  }

  // Check attempts
  if (otpRecord.attempts >= 5) {
    await logAudit({
      actorUserId,
      action: 'OTP_VERIFY_FAILED',
      entityType: 'OTP',
      metadata: { email, purpose, reason: 'max_attempts' },
    });
    return { valid: false, reason: 'Maximum attempts exceeded' };
  }

  // Increment attempts
  await prisma.otpCode.update({
    where: { id: otpRecord.id },
    data: { attempts: otpRecord.attempts + 1 },
  });

  // Verify code
  if (otpRecord.codeHash !== codeHash) {
    await logAudit({
      actorUserId,
      action: 'OTP_VERIFY_FAILED',
      entityType: 'OTP',
      metadata: { email, purpose, reason: 'invalid_code' },
    });
    return { valid: false, reason: 'Invalid OTP code' };
  }

  // Mark as verified
  await prisma.otpCode.update({
    where: { id: otpRecord.id },
    data: { verifiedAt: new Date() },
  });

  await logAudit({
    actorUserId,
    action: 'OTP_VERIFIED',
    entityType: 'OTP',
    metadata: { email, purpose },
  });

  return { valid: true };
}
