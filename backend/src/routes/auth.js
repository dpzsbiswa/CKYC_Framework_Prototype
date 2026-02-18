import express from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma.js';
import { generateToken } from '../middleware/auth.js';
import { authenticate } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validation.js';
import { authLimiter, otpLimiter, otpVerifyLimiter } from '../middleware/rateLimit.js';
import { createAndSendOtp, verifyOtp } from '../utils/otp.js';
import { logAudit } from '../utils/audit.js';

const router = express.Router();

/**
 * POST /api/auth/register
 * Register new customer
 */
router.post(
  '/register',
  // OTP creation is the sensitive part here; use the OTP limiter (email+IP keyed).
  otpLimiter,
  validate(schemas.register),
  async (req, res) => {
    try {
      const { email, password } = req.body;

      // Check if user exists
      const existing = await prisma.user.findUnique({
        where: { email },
      });

      if (existing) {
        return res.status(400).json({ error: 'Email already registered' });
      }

      // Create OTP
      await createAndSendOtp(email, 'REGISTER');

      await logAudit({
        action: 'USER_REGISTER_ATTEMPT',
        entityType: 'USER',
        metadata: { email },
      });

      res.json({
        message: 'OTP sent to your email. Please verify to complete registration.',
        email,
      });
    } catch (error) {
      console.error('Register error:', error);
      res.status(500).json({ error: 'Registration failed' });
    }
  }
);

/**
 * POST /api/auth/verify-otp
 * Verify OTP and complete registration
 */
router.post(
  '/verify-otp',
  // Avoid tripping the strict auth limiter while user is entering OTP;
  // OTP itself already has an attempts cap, so this is a mild backstop.
  otpVerifyLimiter,
  validate(schemas.verifyOtp),
  async (req, res) => {
    try {
      const { email, code, password } = req.body;

      if (!password) {
        return res.status(400).json({ error: 'Password is required' });
      }

      const verification = await verifyOtp(email, code, 'REGISTER');

      if (!verification.valid) {
        return res.status(400).json({ error: verification.reason });
      }

      // Normalize email to lowercase for consistent storage
      const normalizedEmail = email.toLowerCase().trim();

      // Check if user already exists
      let user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
      });

      if (user) {
        return res.status(400).json({ error: 'User already exists. Please login instead.' });
      }

      // Create user with hashed password
      const passwordHash = await bcrypt.hash(password, 10);
      user = await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          role: 'CUSTOMER',
          name: req.body.fullName || null, // Store full name if provided
        },
      });

      await logAudit({
        action: 'USER_REGISTERED',
        entityType: 'USER',
        entityId: user.id,
        metadata: { email },
      });

      res.json({
        message: 'Registration verified successfully. You can now login.',
      });
    } catch (error) {
      console.error('Verify OTP error:', error);
      res.status(500).json({ error: 'Verification failed' });
    }
  }
);

/**
 * POST /api/auth/login
 * Login user
 */
router.post(
  '/login',
  authLimiter,
  validate(schemas.login),
  async (req, res) => {
    try {
      const { email, password } = req.body;

      // Normalize email to lowercase for consistent lookup
      const normalizedEmail = email.toLowerCase().trim();

      console.log('Login attempt:', { email: normalizedEmail, passwordLength: password?.length });

      const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: {
          id: true,
          email: true,
          passwordHash: true,
          role: true,
          name: true,
          isBlocked: true,
          blockRemarks: true,
        },
      });

      if (!user) {
        console.log('User not found:', normalizedEmail);
        await logAudit({
          action: 'LOGIN_FAILED',
          entityType: 'USER',
          metadata: { email: normalizedEmail, reason: 'user_not_found' },
        });
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      console.log('User found:', { email: user.email, role: user.role });

      const validPassword = await bcrypt.compare(password, user.passwordHash);

      if (!validPassword) {
        console.log('Invalid password for:', normalizedEmail);
        await logAudit({
          action: 'LOGIN_FAILED',
          entityType: 'USER',
          metadata: { email: normalizedEmail, reason: 'invalid_password' },
        });
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      console.log('Password valid for:', normalizedEmail);

      // Check if user is blocked - MUST be checked before token generation
      if (user.isBlocked) {
        console.log('User is blocked:', normalizedEmail, 'Role:', user.role);
        await logAudit({
          action: 'LOGIN_FAILED',
          entityType: 'USER',
          metadata: { email: normalizedEmail, reason: 'account_blocked', remarks: user.blockRemarks, role: user.role },
        });
        
        // Customer-specific message
        if (user.role === 'CUSTOMER') {
          return res.status(403).json({ 
            error: 'Account is blocked',
            message: 'Your account is blocked. Please contact your nearest Reporting Entity for further assistance.',
          });
        }
        
        // Generic message for other roles
        return res.status(403).json({ 
          error: 'Account is blocked',
          message: user.blockRemarks || 'Your account has been blocked. Please contact the administrator.',
        });
      }

      // Get user profile information if available
      let name = null;
      let organizationName = null;

      if (user.role === 'CUSTOMER') {
        // First try to get name from User model (set during registration)
        if (user.name) {
          name = user.name;
        } else {
          // Fallback to CustomerProfile if available
          const customerProfile = await prisma.customerProfile.findUnique({
            where: { userId: user.id },
            select: { fullName: true },
          });
          if (customerProfile) {
            name = customerProfile.fullName;
          }
        }
      } else {
        // For other roles, derive name from email
        const emailPrefix = email.split('@')[0];
        name = emailPrefix
          .replace(/\./g, ' ')
          .replace(/\b\w/g, l => l.toUpperCase());
        
        // For BFI and REPORTING_ENTITY, extract organization name
        if (user.role === 'BFI' || user.role === 'REPORTING_ENTITY') {
          const parts = emailPrefix.split('.');
          if (parts.length > 1) {
            organizationName = parts[0]
              .replace(/\b\w/g, l => l.toUpperCase());
          }
        }
      }

      const token = generateToken(user.id, user.role);

      await logAudit({
        actorUserId: user.id,
        action: 'LOGIN_SUCCESS',
        entityType: 'USER',
        entityId: user.id,
        metadata: { email, role: user.role },
      });

      res.json({
        token,
        user: {
          id: user.id,
          email: normalizedEmail, // Use normalized email for consistency
          role: user.role,
          ...(name && { name }),
          ...(organizationName && { organizationName }),
        },
      });
    } catch (error) {
      console.error('Login error:', error);
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        email: req.body?.email,
      });
      res.status(500).json({ error: 'Login failed' });
    }
  }
);

/**
 * POST /api/auth/logout
 * Logout (no-op for JWT, but logs audit)
 */
router.post('/logout', authenticate, async (req, res) => {
  try {
    await logAudit({
      actorUserId: req.user.id,
      action: 'LOGOUT',
      entityType: 'USER',
      entityId: req.user.id,
    });

    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
});

export default router;
