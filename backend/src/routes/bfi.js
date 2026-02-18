import express from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validation.js';
import { logAudit } from '../utils/audit.js';
import { createAndSendOtp, verifyOtp } from '../utils/otp.js';

const router = express.Router();

/**
 * Mask NID number for response (show last 4 digits)
 */
function maskNidForResponse(nid) {
  if (!nid || nid.length < 4) return '****';
  return '******' + nid.slice(-4);
}

/**
 * Build address string from formData
 */
function buildAddressFromFormData(formData) {
  if (!formData) return null;
  
  // Try permanent address first
  const permanentParts = [];
  if (formData.permanentProvince) permanentParts.push(formData.permanentProvince);
  if (formData.permanentDistrict) permanentParts.push(formData.permanentDistrict);
  if (formData.permanentMunicipality) permanentParts.push(formData.permanentMunicipality);
  if (formData.permanentWard) permanentParts.push(`Ward ${formData.permanentWard}`);
  if (formData.permanentTole) permanentParts.push(formData.permanentTole);
  
  if (permanentParts.length > 0) {
    return permanentParts.join(', ');
  }
  
  // Fallback to current address
  const currentParts = [];
  if (formData.currentProvince) currentParts.push(formData.currentProvince);
  if (formData.currentDistrict) currentParts.push(formData.currentDistrict);
  if (formData.currentMunicipality) currentParts.push(formData.currentMunicipality);
  if (formData.currentWard) currentParts.push(`Ward ${formData.currentWard}`);
  if (formData.currentTole) currentParts.push(formData.currentTole);
  
  if (currentParts.length > 0) {
    return currentParts.join(', ');
  }
  
  return null;
}

/**
 * POST /api/bfi/verify-kin
 * Verify KIN and return masked KYC summary
 */
router.post(
  '/verify-kin',
  authenticate,
  requireRole(['BFI']),
  validate(schemas.verifyKin),
  async (req, res) => {
    try {
      const { kin } = req.body;
      const bfiUserId = req.user.id;

      const registryRecord = await prisma.registryRecord.findUnique({
        where: { kin },
        include: {
          customerUser: {
            include: {
              customerProfile: {
                select: {
                  fullName: true,
                  nidMasked: true,
                  dob: true,
                  address: true,
                },
              },
            },
          },
          application: {
            include: {
              reportingEntity: {
                select: {
                  email: true,
                },
              },
            },
          },
        },
      });

      if (!registryRecord) {
        await logAudit({
          actorUserId: bfiUserId,
          action: 'BFI_VERIFY_KIN_FAILED',
          entityType: 'REGISTRY_RECORD',
          metadata: { kin, reason: 'not_found' },
        });

        return res.status(404).json({ error: 'KIN not found' });
      }

      // Log access
      await prisma.bfiAccessLog.create({
        data: {
          bfiUserId,
          kin,
          action: 'VERIFY',
        },
      });

      await logAudit({
        actorUserId: bfiUserId,
        action: 'BFI_VERIFY_KIN',
        entityType: 'REGISTRY_RECORD',
        entityId: registryRecord.id,
        metadata: { kin },
      });

      // Parse application formData if available
      let formData = null;
      if (registryRecord.application?.formData) {
        try {
          formData = JSON.parse(registryRecord.application.formData);
        } catch (e) {
          console.error('Error parsing application form data:', e);
        }
      }

      // Get customer information from customerProfile, fallback to formData
      const customerProfile = registryRecord.customerUser.customerProfile;
      
      console.log(`🔍 Retrieving customer data for KIN: ${kin}`);
      console.log(`   - Has customerProfile: ${!!customerProfile}`);
      console.log(`   - Has formData: ${!!formData}`);
      
      // Extract customer data with fallback to formData
      const customerData = {
        fullName: customerProfile?.fullName || formData?.fullName || null,
        nidMasked: customerProfile?.nidMasked || (formData?.nidNumber ? maskNidForResponse(formData.nidNumber) : null),
        dob: customerProfile?.dob || formData?.dobAD || formData?.dobBS || null,
        address: customerProfile?.address || buildAddressFromFormData(formData) || null,
      };
      
      console.log(`   - Customer Data:`, {
        fullName: customerData.fullName ? '✓' : '✗',
        nidMasked: customerData.nidMasked ? '✓' : '✗',
        dob: customerData.dob ? '✓' : '✗',
        address: customerData.address ? '✓' : '✗',
      });

      // Return masked data with application details
      res.json({
        kin: registryRecord.kin,
        status: registryRecord.status,
        verifiedAt: registryRecord.verifiedAt,
        customerEmail: registryRecord.customerUser?.email || null,
        customer: customerData,
        application: registryRecord.application ? {
          id: registryRecord.application.id,
          status: registryRecord.application.status,
          reportingEntityEmail: registryRecord.application.reportingEntity?.email || null,
          formData: formData,
        } : null,
      });
    } catch (error) {
      console.error('Verify KIN error:', error);
      res.status(500).json({ error: 'Failed to verify KIN' });
    }
  }
);

/**
 * POST /api/bfi/save-kyc
 * Save KYC details for the logged-in BFI user
 */
router.post(
  '/save-kyc',
  authenticate,
  requireRole(['BFI']),
  validate(schemas.saveBfiKyc),
  async (req, res) => {
    try {
      const { kin, kycData, otp } = req.body;
      const bfiUserId = req.user.id;

      // Verify the KIN exists
      const registryRecord = await prisma.registryRecord.findUnique({
        where: { kin },
        include: {
          customerUser: {
            select: {
              email: true,
            },
          },
        },
      });

      if (!registryRecord) {
        return res.status(404).json({ error: 'KIN not found' });
      }

      const customerEmail = registryRecord.customerUser?.email;
      if (!customerEmail) {
        return res.status(400).json({ error: 'Customer email not found for this KIN' });
      }

      // Verify OTP before saving
      const verification = await verifyOtp(
        customerEmail,
        otp,
        'BFI_SAVE_KYC',
        bfiUserId
      );

      if (!verification.valid) {
        return res.status(400).json({ error: verification.reason });
      }

      // Check if already saved, update if exists, create if not
      const existingSaved = await prisma.bfiSavedKyc.findUnique({
        where: {
          bfiUserId_kin: {
            bfiUserId,
            kin,
          },
        },
      });

      const kycDataJson = JSON.stringify(kycData);

      if (existingSaved) {
        // Update existing record
        await prisma.bfiSavedKyc.update({
          where: { id: existingSaved.id },
          data: {
            kycData: kycDataJson,
          },
        });
      } else {
        // Create new record
        await prisma.bfiSavedKyc.create({
          data: {
            bfiUserId,
            kin,
            kycData: kycDataJson,
          },
        });
      }

      await logAudit({
        actorUserId: bfiUserId,
        action: 'BFI_SAVE_KYC',
        entityType: 'BFI_SAVED_KYC',
        metadata: { kin },
      });

      res.json({ message: 'KYC details saved successfully' });
    } catch (error) {
      console.error('Save KYC error:', error);
      res.status(500).json({ error: 'Failed to save KYC details' });
    }
  }
);

/**
 * POST /api/bfi/save-kyc/send-otp
 * Send OTP to customer email for saving KYC
 */
router.post(
  '/save-kyc/send-otp',
  authenticate,
  requireRole(['BFI']),
  validate(schemas.sendBfiSaveKycOtp),
  async (req, res) => {
    try {
      const { kin } = req.body;
      const bfiUserId = req.user.id;

      const registryRecord = await prisma.registryRecord.findUnique({
        where: { kin },
        include: {
          customerUser: {
            select: {
              email: true,
            },
          },
        },
      });

      if (!registryRecord) {
        return res.status(404).json({ error: 'KIN not found' });
      }

      const customerEmail = registryRecord.customerUser?.email;
      if (!customerEmail) {
        return res.status(400).json({ error: 'Customer email not found for this KIN' });
      }

      await createAndSendOtp(customerEmail, 'BFI_SAVE_KYC', bfiUserId);

      res.json({ message: 'OTP sent to customer email for KYC save verification' });
    } catch (error) {
      console.error('Send BFI save KYC OTP error:', error);
      res.status(500).json({ error: 'Failed to send OTP' });
    }
  }
);

/**
 * GET /api/bfi/saved-kyc
 * Get all saved KYC details for the logged-in BFI user
 */
router.get(
  '/saved-kyc',
  authenticate,
  requireRole(['BFI']),
  async (req, res) => {
    try {
      const bfiUserId = req.user.id;

      const savedKycs = await prisma.bfiSavedKyc.findMany({
        where: { bfiUserId },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          kin: true,
          kycData: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      // Parse kycData JSON strings
      const parsedKycs = savedKycs.map(saved => ({
        id: saved.id,
        kin: saved.kin,
        kycData: JSON.parse(saved.kycData),
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt,
      }));

      res.json(parsedKycs);
    } catch (error) {
      console.error('Get saved KYC error:', error);
      res.status(500).json({ error: 'Failed to fetch saved KYC details' });
    }
  }
);

/**
 * GET /api/bfi/logs
 * Get BFI activity logs from audit logs
 */
router.get(
  '/logs',
  authenticate,
  requireRole(['BFI']),
  async (req, res) => {
    try {
      const bfiUserId = req.user.id;

      // Get all audit logs performed by this BFI
      const logs = await prisma.auditLog.findMany({
        where: {
          actorUserId: bfiUserId,
          action: {
            in: [
              'BFI_VERIFY_KIN',
              'BFI_VERIFY_KIN_FAILED',
              'BFI_SAVE_KYC',
            ],
          },
        },
        include: {
          actorUser: {
            select: {
              id: true,
              email: true,
              role: true,
            },
          },
        },
        orderBy: { timestamp: 'desc' },
      });

      // Format the logs with metadata
      const result = logs.map(log => {
        let metadata = {};
        try {
          if (log.metadataJson) {
            metadata = JSON.parse(log.metadataJson);
          }
        } catch (e) {
          // Ignore parse errors
        }

        // Map action to user-friendly message
        const actionMessages = {
          'BFI_VERIFY_KIN': 'KIN Verified',
          'BFI_VERIFY_KIN_FAILED': 'KIN Verification Failed',
          'BFI_SAVE_KYC': 'KYC Saved',
        };

        return {
          id: log.id,
          action: actionMessages[log.action] || log.action,
          actionCode: log.action,
          entityType: log.entityType,
          entityId: log.entityId,
          timestamp: log.timestamp,
          metadata: metadata,
        };
      });

      res.json(result);
    } catch (error) {
      console.error('Get BFI logs error:', error);
      res.status(500).json({ error: 'Failed to fetch logs' });
    }
  }
);

export default router;
