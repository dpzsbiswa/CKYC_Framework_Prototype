import { prisma } from '../lib/prisma.js';
import { generateToken, hashToken } from './crypto.js';
import { config } from '../config/env.js';
import { sendKinEmail } from './email.js';
import { logAudit } from './audit.js';

/**
 * Generate unique KIN
 * Format: CKYC-YYYY-XXXXXX (where YYYY is current year, XXXXXX is alphanumeric)
 */
export async function generateKin() {
  let kin;
  let exists = true;
  let attempts = 0;
  const maxAttempts = 100;
  
  // Get current year
  const currentYear = new Date().getFullYear();
  
  // Characters to use: numbers 0-9 and uppercase letters A-Z
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  
  while (exists && attempts < maxAttempts) {
    attempts++;
    
    // Generate 6-character alphanumeric code with mix of numbers and letters
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    
    kin = `CKYC-${currentYear}-${code}`;
    
    const existing = await prisma.registryRecord.findUnique({
      where: { kin },
    });
    exists = !!existing;
  }
  
  if (attempts >= maxAttempts) {
    throw new Error('Failed to generate unique KIN after maximum attempts');
  }
  
  console.log(`✅ Generated new KIN: ${kin} (attempts: ${attempts})`);
  return kin;
}

/**
 * Create one-time KIN token and send email
 */
export async function createKinToken(kin, customerEmail, customerUserId, applicationId) {
  const token = generateToken();
  const tokenHash = hashToken(token);
  
  // Ensure minimum TTL of 15 minutes, calculate expiration time
  const ttlMinutes = Math.max(15, config.app.kinLinkTtlMin || 15); // Ensure at least 15 minutes
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);

  console.log(`🔑 Creating KIN token for ${customerEmail}:`);
  console.log(`   - Token hash: ${tokenHash.substring(0, 20)}...`);
  console.log(`   - Created at: ${new Date().toISOString()}`);
  console.log(`   - Expires at: ${expiresAt.toISOString()}`);
  console.log(`   - TTL: ${ttlMinutes} minutes`);

  await prisma.kinToken.create({
    data: {
      tokenHash,
      kin,
      expiresAt,
      used: false,
    },
  });

  const kinLink = `${config.app.baseUrl}/customer/kin?token=${token}`;
  
  // Log the generated KIN link for debugging
  console.log(`📧 Generating KIN link for ${customerEmail}: ${kinLink}`);
  console.log(`   - Link expires: ${expiresAt.toISOString()}`);

  await sendKinEmail(customerEmail, kinLink);

  await logAudit({
    actorUserId: null, // System action
    action: 'KIN_TOKEN_CREATED',
    entityType: 'KIN_TOKEN',
    entityId: applicationId,
    metadata: { kin, customerEmail },
  });

  return { token, kinLink };
}

/**
 * Redeem KIN token
 */
export async function redeemKinToken(token) {
  const tokenHash = hashToken(token);

  const tokenRecord = await prisma.kinToken.findUnique({
    where: { tokenHash },
  });

  if (!tokenRecord) {
    console.log(`❌ Token not found: ${tokenHash.substring(0, 20)}...`);
    return { valid: false, reason: 'Invalid token' };
  }

  const now = new Date();
  // Ensure expiresAt is a Date object (handle both Date and string from DB)
  const expiresAt = tokenRecord.expiresAt instanceof Date 
    ? tokenRecord.expiresAt 
    : new Date(tokenRecord.expiresAt);
  
  console.log(`🔍 Validating token: ${tokenHash.substring(0, 20)}...`);
  console.log(`   - Current time: ${now.toISOString()} (${now.getTime()})`);
  console.log(`   - Expires at: ${expiresAt.toISOString()} (${expiresAt.getTime()})`);
  console.log(`   - Used: ${tokenRecord.used}`);
  
  const timeUntilExpiry = Math.round((expiresAt.getTime() - now.getTime()) / 1000 / 60);
  console.log(`   - Time until expiry: ${timeUntilExpiry} minutes`);

  if (tokenRecord.used) {
    console.log(`❌ Token already used`);
    return { valid: false, reason: 'Token already used' };
  }

  // Compare dates properly (handle timezone issues) - add 1 second buffer for clock drift
  if (now.getTime() >= (expiresAt.getTime() - 1000)) {
    console.log(`❌ Token expired. Current: ${now.getTime()}, Expires: ${expiresAt.getTime()}, Diff: ${expiresAt.getTime() - now.getTime()}ms`);
    return { valid: false, reason: 'Token expired' };
  }
  
  console.log(`✅ Token is valid, marking as used...`);

  // Mark as used atomically - use update with a check to prevent race conditions
  try {
    const updated = await prisma.kinToken.updateMany({
      where: { 
        id: tokenRecord.id,
        used: false, // Only update if not already used (prevents race conditions)
      },
      data: {
        used: true,
        usedAt: new Date(),
      },
    });

    if (updated.count === 0) {
      // Token was already marked as used between check and update (race condition)
      console.log(`⚠️ Token was already used (race condition detected)`);
      return { valid: false, reason: 'Token already used' };
    }

    console.log(`✅ Token successfully marked as used`);
  } catch (error) {
    console.error(`❌ Error marking token as used:`, error);
    throw error;
  }

  await logAudit({
    actorUserId: null,
    action: 'KIN_TOKEN_REDEEMED',
    entityType: 'KIN_TOKEN',
    metadata: { kin: tokenRecord.kin },
  });

  return { valid: true, kin: tokenRecord.kin };
}
