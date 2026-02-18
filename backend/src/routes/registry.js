import express from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validation.js';
import { generateKin, createKinToken } from '../utils/kin.js';
import { encryptPayload } from '../utils/crypto.js';
import { logAudit } from '../utils/audit.js';
import { config } from '../config/env.js';

const router = express.Router();

/**
 * GET /api/registry/applications
 * Get all applications (with optional status filter)
 */
router.get(
  '/applications',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  async (req, res) => {
    try {
      const { status } = req.query;
      const whereClause = status 
        ? { status }
        : { status: { in: ['SENT_TO_REGISTRY', 'KIN_ISSUED', 'REJECTED'] } };

      const applications = await prisma.application.findMany({
        where: whereClause,
        include: {
          customerUser: {
            select: {
              email: true,
            },
          },
          reportingEntity: {
            select: {
              email: true,
            },
          },
          documents: {
            select: {
              id: true,
              type: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const result = applications.map(app => {
        let formData = null;
        if (app.formData) {
          try {
            formData = JSON.parse(app.formData);
          } catch (e) {
            console.error('Error parsing form data:', e);
          }
        }

        return {
          id: app.id,
          status: app.status,
          createdAt: app.createdAt,
          updatedAt: app.updatedAt,
          appointmentDate: app.appointmentDate,
          customerEmail: app.customerUser.email,
          reportingEntityEmail: app.reportingEntity?.email || 'N/A',
          formData: formData,
          documentCount: app.documents.length,
        };
      });

      res.json(result);
    } catch (error) {
      console.error('Get applications error:', error);
      res.status(500).json({ error: 'Failed to fetch applications' });
    }
  }
);

/**
 * GET /api/registry/pending
 * Get pending applications (backward compatibility)
 */
router.get(
  '/pending',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  async (req, res) => {
    try {
      const applications = await prisma.application.findMany({
        where: {
          status: 'SENT_TO_REGISTRY',
        },
        include: {
          customerUser: {
            select: {
              email: true,
            },
          },
          reportingEntity: {
            select: {
              email: true,
            },
          },
          documents: {
            select: {
              id: true,
              type: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const result = applications.map(app => {
        let formData = null;
        if (app.formData) {
          try {
            formData = JSON.parse(app.formData);
          } catch (e) {
            console.error('Error parsing form data:', e);
          }
        }

        return {
          id: app.id,
          status: app.status,
          createdAt: app.createdAt,
          updatedAt: app.updatedAt,
          appointmentDate: app.appointmentDate,
          customerEmail: app.customerUser.email,
          reportingEntityEmail: app.reportingEntity?.email || 'N/A',
          formData: formData,
          documentCount: app.documents.length,
        };
      });

      res.json(result);
    } catch (error) {
      console.error('Get pending applications error:', error);
      res.status(500).json({ error: 'Failed to fetch pending applications' });
    }
  }
);

/**
 * GET /api/registry/applications/:id
 * Get application details by ID
 */
router.get(
  '/applications/:id',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  async (req, res) => {
    try {
      const { id } = req.params;

      const application = await prisma.application.findUnique({
        where: { id },
        include: {
          customerUser: {
            select: {
              email: true,
            },
          },
          reportingEntity: {
            select: {
              email: true,
            },
          },
          documents: {
            select: {
              id: true,
              type: true,
              createdAt: true,
            },
          },
        },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      let formData = null;
      if (application.formData) {
        try {
          formData = JSON.parse(application.formData);
        } catch (e) {
          console.error('Error parsing form data:', e);
        }
      }

      const responseData = {
        id: application.id,
        status: application.status,
        createdAt: application.createdAt,
        updatedAt: application.updatedAt,
        appointmentDate: application.appointmentDate,
        customerEmail: application.customerUser.email,
        reportingEntityEmail: application.reportingEntity?.email || 'N/A',
        formData: formData,
        documentCount: application.documents.length,
      };

      console.log('Sending application data to registry admin:', {
        id: responseData.id,
        status: responseData.status,
        hasFormData: !!responseData.formData,
        documentCount: responseData.documentCount,
      });

      res.json(responseData);
    } catch (error) {
      console.error('Get application error:', error);
      res.status(500).json({ error: 'Failed to fetch application' });
    }
  }
);

/**
 * POST /api/registry/:appId/approve
 * Approve application and generate KIN
 */
router.post(
  '/:appId/approve',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  validate(schemas.approveApplication),
  async (req, res) => {
    try {
      const { appId } = req.params;
      const adminId = req.user.id;

      const application = await prisma.application.findUnique({
        where: { id: appId },
        include: {
          customerUser: {
            include: {
              customerProfile: true,
            },
          },
        },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.status !== 'SENT_TO_REGISTRY') {
        return res.status(400).json({ error: 'Application is not in SENT_TO_REGISTRY status' });
      }

      // Generate KIN
      const kin = await generateKin();

      // Create registry record
      const registryRecord = await prisma.registryRecord.create({
        data: {
          kin,
          customerUserId: application.customerUserId,
          status: 'APPROVED',
          verifiedAt: new Date(),
          applicationId: appId,
        },
      });

      // Update application status
      await prisma.application.update({
        where: { id: appId },
        data: {
          status: 'KIN_ISSUED',
          updatedAt: new Date(),
        },
      });

      // Create encrypted payload for NID record (if needed)
      const customerProfile = application.customerUser.customerProfile;
      if (customerProfile) {
        const payload = {
          name: customerProfile.fullName,
          dob: customerProfile.dob,
          address: customerProfile.address,
        };
        const encryptedPayload = encryptPayload(payload);

        // Store in NID records (if not exists)
        await prisma.nidRecord.upsert({
          where: { nidHash: customerProfile.nidHash },
          update: {
            encryptedPayload,
          },
          create: {
            nidHash: customerProfile.nidHash,
            nidMasked: customerProfile.nidMasked,
            encryptedPayload,
          },
        });
      }

      // Create one-time token and send email
      await createKinToken(
        kin,
        application.customerUser.email,
        application.customerUserId,
        appId
      );

      await logAudit({
        actorUserId: adminId,
        action: 'APPLICATION_APPROVED',
        entityType: 'APPLICATION',
        entityId: appId,
        metadata: { kin },
      });

      res.json({
        id: appId,
        status: 'KIN_ISSUED',
        kin,
        message: 'Application approved and KIN issued. Customer will receive email with one-time link.',
      });
    } catch (error) {
      console.error('Approve application error:', error);
      res.status(500).json({ error: 'Failed to approve application' });
    }
  }
);

/**
 * POST /api/registry/:appId/reject
 * Reject application
 */
router.post(
  '/:appId/reject',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  validate(schemas.rejectApplication),
  async (req, res) => {
    try {
      const { appId } = req.params;
      const { reason } = req.body;
      const adminId = req.user.id;

      const application = await prisma.application.findUnique({
        where: { id: appId },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.status !== 'SENT_TO_REGISTRY') {
        return res.status(400).json({ error: 'Application is not in SENT_TO_REGISTRY status' });
      }

      // When Registry rejects, set status back to RE_VERIFIED so Reporting Entity can fix issues and forward again
      const updated = await prisma.application.update({
        where: { id: appId },
        data: {
          status: 'RE_VERIFIED',
          updatedAt: new Date(),
        },
      });

      await logAudit({
        actorUserId: adminId,
        action: 'APPLICATION_REJECTED',
        entityType: 'APPLICATION',
        entityId: appId,
        metadata: { reason: reason || 'No reason provided' },
      });

      res.json({
        id: updated.id,
        status: updated.status,
        message: 'Application rejected',
      });
    } catch (error) {
      console.error('Reject application error:', error);
      res.status(500).json({ error: 'Failed to reject application' });
    }
  }
);

/**
 * GET /api/registry/kin/:kin
 * Lookup KYC details by KIN (Registry Admin only)
 */
router.get(
  '/kin/:kin',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  async (req, res) => {
    try {
      const { kin } = req.params;

      const registryRecord = await prisma.registryRecord.findUnique({
        where: { kin },
        include: {
          customerUser: {
            include: {
              customerProfile: true,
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
        return res.status(404).json({ error: 'KIN not found' });
      }

      let formData = null;
      if (registryRecord.application?.formData) {
        try {
          formData = JSON.parse(registryRecord.application.formData);
        } catch (e) {
          console.error('Error parsing form data:', e);
        }
      }

      await logAudit({
        actorUserId: req.user.id,
        action: 'REGISTRY_KIN_LOOKUP',
        entityType: 'REGISTRY_RECORD',
        entityId: registryRecord.id,
        metadata: { kin },
      });

      res.json({
        kin: registryRecord.kin,
        status: registryRecord.status,
        verifiedAt: registryRecord.verifiedAt,
        customer: {
          fullName: registryRecord.customerUser.customerProfile?.fullName,
          nidMasked: registryRecord.customerUser.customerProfile?.nidMasked,
          dob: registryRecord.customerUser.customerProfile?.dob,
          address: registryRecord.customerUser.customerProfile?.address,
        },
        application: registryRecord.application ? {
          id: registryRecord.application.id,
          status: registryRecord.application.status,
          reportingEntityEmail: registryRecord.application.reportingEntity?.email,
          formData: formData,
        } : null,
      });
    } catch (error) {
      console.error('KIN lookup error:', error);
      res.status(500).json({ error: 'Failed to lookup KIN' });
    }
  }
);

/**
 * POST /api/registry/applications/:appId/resend-kin
 * Resend KIN token to customer
 */
router.post(
  '/applications/:appId/resend-kin',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  async (req, res) => {
    try {
      const { appId } = req.params;
      const adminId = req.user.id;

      const application = await prisma.application.findUnique({
        where: { id: appId },
        include: {
          customerUser: {
            select: {
              email: true,
              id: true,
            },
          },
          registryRecord: {
            select: {
              kin: true,
            },
          },
        },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.status !== 'KIN_ISSUED') {
        return res.status(400).json({ error: 'Application does not have an issued KIN' });
      }

      if (!application.registryRecord) {
        return res.status(404).json({ error: 'KIN record not found for this application' });
      }

      const kin = application.registryRecord.kin;

      console.log(`🔄 Resending KIN for application ${appId} to ${application.customerUser.email}`);
      console.log(`   - KIN: ${kin}`);
      console.log(`   - Current time: ${new Date().toISOString()}`);
      console.log(`   - TTL config: ${config.app.kinLinkTtlMin} minutes`);

      // Invalidate/expire all existing unused tokens for this KIN before creating a new one
      // This ensures customers must use the latest email link
      const existingTokens = await prisma.kinToken.findMany({
        where: {
          kin: kin,
          used: false,
        },
      });

      if (existingTokens.length > 0) {
        console.log(`   - Invalidating ${existingTokens.length} existing unused token(s) for this KIN`);
        // Mark existing unused tokens as expired by setting expiresAt to past date
        await prisma.kinToken.updateMany({
          where: {
            kin: kin,
            used: false,
          },
          data: {
            expiresAt: new Date(Date.now() - 1000), // Set to 1 second ago (expired)
          },
        });
      }

      // Create new one-time token and send email
      const result = await createKinToken(
        kin,
        application.customerUser.email,
        application.customerUser.id,
        appId
      );

      console.log(`✅ KIN token created successfully. Expires at: ${result.kinLink}`);

      await logAudit({
        actorUserId: adminId,
        action: 'KIN_RESENT',
        entityType: 'APPLICATION',
        entityId: appId,
        metadata: { kin, customerEmail: application.customerUser.email },
      });

      res.json({
        kin,
        message: 'KIN token has been resent to customer email. The link will be valid for 15 minutes.',
      });
    } catch (error) {
      console.error('Resend KIN error:', error);
      res.status(500).json({ error: 'Failed to resend KIN' });
    }
  }
);

/**
 * GET /api/registry/users/counts
 * Get counts of users by role (REGISTRY_ADMIN only)
 */
router.get(
  '/users/counts',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  async (req, res) => {
    try {
      const [reportingEntityCount, bfiCount, customerCount] = await Promise.all([
        prisma.user.count({
          where: {
            role: 'REPORTING_ENTITY',
          },
        }),
        prisma.user.count({
          where: {
            role: 'BFI',
            email: {
              in: ['bfi.banka@ckyc.local', 'bfi.financeb@ckyc.local'],
            },
          },
        }),
        prisma.user.count({
          where: {
            role: 'CUSTOMER',
          },
        }),
      ]);

      res.json({
        reportingEntities: reportingEntityCount,
        bfi: bfiCount,
        customers: customerCount,
      });
    } catch (error) {
      console.error('Get user counts error:', error);
      res.status(500).json({ error: 'Failed to fetch user counts' });
    }
  }
);

/**
 * GET /api/registry/users/reporting-entities
 * Get all Reporting Entity users with statistics and activity logs (REGISTRY_ADMIN only)
 */
router.get(
  '/users/reporting-entities',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  async (req, res) => {
    try {
      const users = await prisma.user.findMany({
        where: {
          role: 'REPORTING_ENTITY',
        },
        select: {
          id: true,
          email: true,
          createdAt: true,
          isBlocked: true,
          blockRemarks: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      // Get statistics and activity logs for each user
      const result = await Promise.all(users.map(async (user) => {
        // Format name from email
        let name = 'RE 01';
        if (user.email === 're01.user@ckyc.local' || user.email === 're.user@ckyc.local') {
          name = 'RE 01';
        } else {
          const emailPrefix = user.email.split('@')[0];
          name = emailPrefix
            .replace(/\./g, ' ')
            .replace(/\b\w/g, l => l.toUpperCase());
        }

        // Get application statistics
        const [received, approved, forwarded, rejected] = await Promise.all([
          prisma.application.count({
            where: { reportingEntityId: user.id, status: 'SUBMITTED' },
          }),
          prisma.application.count({
            where: { reportingEntityId: user.id, status: 'KIN_ISSUED' },
          }),
          prisma.application.count({
            where: { reportingEntityId: user.id, status: 'SENT_TO_REGISTRY' },
          }),
          prisma.application.count({
            where: { reportingEntityId: user.id, status: 'REJECTED' },
          }),
        ]);

        // Get rejected applications with reasons
        const rejectedApps = await prisma.application.findMany({
          where: {
            reportingEntityId: user.id,
            status: 'REJECTED',
          },
          select: {
            id: true,
            updatedAt: true,
          },
          orderBy: { updatedAt: 'desc' },
        });

        // Get all rejection audit logs at once for efficiency
        const rejectedAppIds = rejectedApps.map(app => app.id);
        const rejectionLogs = rejectedAppIds.length > 0 ? await prisma.auditLog.findMany({
          where: {
            entityType: 'APPLICATION',
            entityId: { in: rejectedAppIds },
            action: 'APPLICATION_REJECTED',
          },
          orderBy: { timestamp: 'desc' },
        }) : [];

        // Create a map of applicationId -> rejection reason
        const rejectionMap = new Map();
        for (const log of rejectionLogs) {
          if (!log.entityId) continue;
          if (!rejectionMap.has(log.entityId)) {
            let reason = 'No reason provided';
            if (log.metadataJson) {
              try {
                const metadata = JSON.parse(log.metadataJson);
                reason = metadata.reason || 'No reason provided';
              } catch (e) {
                // Ignore parse errors
              }
            }
            rejectionMap.set(log.entityId, reason);
          }
        }

        // Map rejected applications with their reasons
        const rejectedReasons = rejectedApps.map((app) => ({
          applicationId: app.id,
          rejectedAt: app.updatedAt,
          reason: rejectionMap.get(app.id) || 'No reason provided',
        }));

        // Get activity logs for this reporting entity
        const activityLogs = await prisma.auditLog.findMany({
          where: {
            actorUserId: user.id,
            action: {
              in: ['APPLICATION_RE_VERIFIED', 'APPLICATION_FORWARDED', 'NID_VALIDATED'],
            },
          },
          include: {
            actorUser: {
              select: {
                email: true,
              },
            },
          },
          orderBy: { timestamp: 'desc' },
          take: 50, // Limit to last 50 activities
        });

        const formattedLogs = activityLogs.map(log => {
          let metadata = {};
          try {
            if (log.metadataJson) {
              metadata = JSON.parse(log.metadataJson);
            }
          } catch (e) {
            // Ignore parse errors
          }

          return {
            id: log.id,
            action: log.action,
            entityType: log.entityType,
            entityId: log.entityId,
            timestamp: log.timestamp,
            metadata: metadata,
          };
        });

        return {
          id: user.id,
          email: user.email,
          name: name,
          createdAt: user.createdAt,
          isActive: !user.isBlocked,
          isBlocked: user.isBlocked,
          blockRemarks: user.blockRemarks,
          statistics: {
            received: received,
            approved: approved,
            forwarded: forwarded,
            rejected: rejected,
          },
          rejectedApplications: rejectedReasons,
          activityLogs: formattedLogs,
        };
      }));

      res.json(result);
    } catch (error) {
      console.error('Get reporting entities error:', error);
      res.status(500).json({ error: 'Failed to fetch reporting entities' });
    }
  }
);

/**
 * GET /api/registry/users/bfi
 * Get all BFI users with saved KYC count and activity logs (REGISTRY_ADMIN only)
 * Only returns demo BFI users: bfi.banka@ckyc.local and bfi.financeb@ckyc.local
 */
router.get(
  '/users/bfi',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  async (req, res) => {
    try {
      // Only get the two demo BFI users
      const users = await prisma.user.findMany({
        where: {
          role: 'BFI',
          email: {
            in: ['bfi.banka@ckyc.local', 'bfi.financeb@ckyc.local'],
          },
        },
        select: {
          id: true,
          email: true,
          createdAt: true,
          isBlocked: true,
          blockRemarks: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      // Get saved KYC data and activity logs for each user
      const result = await Promise.all(users.map(async (user) => {
        // Format name from email
        const emailPrefix = user.email.split('@')[0];
        const name = emailPrefix
          .replace(/\./g, ' ')
          .replace(/\b\w/g, l => l.toUpperCase());

        // Get saved KYC count and details
        const savedKycs = await prisma.bfiSavedKyc.findMany({
          where: { bfiUserId: user.id },
          select: {
            id: true,
            kin: true,
            kycData: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { updatedAt: 'desc' },
        });

        const savedKycDetails = savedKycs.map(saved => {
          let kycData = {};
          try {
            kycData = JSON.parse(saved.kycData);
          } catch (e) {
            // Ignore parse errors
          }

          return {
            id: saved.id,
            kin: saved.kin,
            kycData: kycData,
            savedAt: saved.createdAt,
            updatedAt: saved.updatedAt,
          };
        });

        // Get activity logs for this BFI
        const activityLogs = await prisma.auditLog.findMany({
          where: {
            actorUserId: user.id,
            action: {
              in: ['BFI_VERIFY_KIN', 'BFI_VERIFY_KIN_FAILED', 'BFI_SAVE_KYC', 'RE_KIN_LOOKUP'],
            },
          },
          include: {
            actorUser: {
              select: {
                email: true,
              },
            },
          },
          orderBy: { timestamp: 'desc' },
          take: 50, // Limit to last 50 activities
        });

        const formattedLogs = activityLogs.map(log => {
          let metadata = {};
          try {
            if (log.metadataJson) {
              metadata = JSON.parse(log.metadataJson);
            }
          } catch (e) {
            // Ignore parse errors
          }

          return {
            id: log.id,
            action: log.action,
            entityType: log.entityType,
            entityId: log.entityId,
            timestamp: log.timestamp,
            metadata: metadata,
          };
        });

        return {
          id: user.id,
          email: user.email,
          name: name,
          createdAt: user.createdAt,
          isActive: !user.isBlocked,
          isBlocked: user.isBlocked,
          blockRemarks: user.blockRemarks,
          savedKycCount: savedKycs.length,
          savedKycDetails: savedKycDetails,
          activityLogs: formattedLogs,
        };
      }));

      res.json(result);
    } catch (error) {
      console.error('Get BFI users error:', error);
      res.status(500).json({ error: 'Failed to fetch BFI users' });
    }
  }
);

/**
 * GET /api/registry/users/customers
 * Get all Customer users with profile information (REGISTRY_ADMIN only)
 */
router.get(
  '/users/customers',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  async (req, res) => {
    try {
      const users = await prisma.user.findMany({
        where: {
          role: 'CUSTOMER',
        },
        include: {
          customerProfile: {
            select: {
              fullName: true,
              nidMasked: true,
              dob: true,
              phone: true,
              address: true,
            },
          },
          applications: {
            select: {
              id: true,
              status: true,
            },
            orderBy: {
              createdAt: 'desc',
            },
            take: 1, // Get latest application
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      const result = users.map((user) => {
        // Get name from user.name, customerProfile.fullName, or email
        let name = user.name;
        if (!name && user.customerProfile) {
          name = user.customerProfile.fullName;
        }
        if (!name) {
          // Fallback to email prefix
          const emailPrefix = user.email.split('@')[0];
          name = emailPrefix
            .replace(/\./g, ' ')
            .replace(/\b\w/g, l => l.toUpperCase());
        }

        // Get application statistics
        const applicationCount = user.applications.length;
        const latestApplication = user.applications[0] || null;
        const hasKINIssued = user.applications.some(app => app.status === 'KIN_ISSUED');

        return {
          id: user.id,
          email: user.email,
          name: name,
          createdAt: user.createdAt,
          isActive: !user.isBlocked, // Active if not blocked
          isBlocked: user.isBlocked,
          blockRemarks: user.blockRemarks,
          profile: user.customerProfile ? {
            fullName: user.customerProfile.fullName,
            nidMasked: user.customerProfile.nidMasked,
            dob: user.customerProfile.dob,
            phone: user.customerProfile.phone,
            address: user.customerProfile.address,
          } : null,
          statistics: {
            applicationCount,
            latestApplicationStatus: latestApplication?.status || null,
            hasKINIssued,
          },
        };
      });

      res.json(result);
    } catch (error) {
      console.error('Get customers error:', error);
      res.status(500).json({ error: 'Failed to fetch customers' });
    }
  }
);

/**
 * POST /api/registry/users/:id/block
 * Block a user account with remarks (REGISTRY_ADMIN only)
 */
router.post(
  '/users/:id/block',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  validate(schemas.blockUser),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { remarks } = req.body;

      // Check if user exists
      const user = await prisma.user.findUnique({
        where: { id },
        select: { id: true, email: true, role: true, isBlocked: true },
      });

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Don't allow blocking REGISTRY_ADMIN users
      if (user.role === 'REGISTRY_ADMIN') {
        return res.status(403).json({ error: 'Cannot block Registry Admin accounts' });
      }

      // Update user to blocked
      const updatedUser = await prisma.user.update({
        where: { id },
        data: {
          isBlocked: true,
          blockRemarks: remarks,
        },
      });

      await logAudit({
        actorUserId: req.user.id,
        action: 'USER_BLOCKED',
        entityType: 'USER',
        entityId: id,
        metadata: { email: user.email, role: user.role, remarks },
      });

      res.json({
        id: updatedUser.id,
        email: updatedUser.email,
        isBlocked: updatedUser.isBlocked,
        blockRemarks: updatedUser.blockRemarks,
        message: 'User account blocked successfully',
      });
    } catch (error) {
      console.error('Block user error:', error);
      res.status(500).json({ error: 'Failed to block user account' });
    }
  }
);

/**
 * POST /api/registry/users/:id/unblock
 * Unblock a user account with remarks (REGISTRY_ADMIN only)
 */
router.post(
  '/users/:id/unblock',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  validate(schemas.unblockUser),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { remarks } = req.body;

      // Check if user exists
      const user = await prisma.user.findUnique({
        where: { id },
        select: { id: true, email: true, role: true, isBlocked: true },
      });

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Update user to unblocked
      const updatedUser = await prisma.user.update({
        where: { id },
        data: {
          isBlocked: false,
          blockRemarks: null,
        },
      });

      await logAudit({
        actorUserId: req.user.id,
        action: 'USER_UNBLOCKED',
        entityType: 'USER',
        entityId: id,
        metadata: { email: user.email, role: user.role, remarks },
      });

      res.json({
        id: updatedUser.id,
        email: updatedUser.email,
        isBlocked: updatedUser.isBlocked,
        message: 'User account unblocked successfully',
      });
    } catch (error) {
      console.error('Unblock user error:', error);
      res.status(500).json({ error: 'Failed to unblock user account' });
    }
  }
);

/**
 * GET /api/registry/activity-logs
 * Get all activity logs for the logged-in Registry Admin
 */
router.get(
  '/activity-logs',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  async (req, res) => {
    try {
      const adminId = req.user.id;

      // Get all audit logs performed by this registry admin
      const logs = await prisma.auditLog.findMany({
        where: {
          actorUserId: adminId,
          action: {
            in: [
              'APPLICATION_APPROVED',
              'APPLICATION_REJECTED',
              'KIN_RESENT',
              'USER_BLOCKED',
              'USER_UNBLOCKED',
              'USER_CREATED',
              'USER_UPDATED',
              'USER_DELETED',
              'REPORT_EMAIL_SENT',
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
          'APPLICATION_APPROVED': 'Application Approved',
          'APPLICATION_REJECTED': 'Application Rejected',
          'KIN_RESENT': 'KIN Resent',
          'USER_BLOCKED': 'User Account Blocked',
          'USER_UNBLOCKED': 'User Account Unblocked',
          'USER_CREATED': 'User Account Created',
          'USER_UPDATED': 'User Account Updated',
          'USER_DELETED': 'User Account Deleted',
          'REPORT_EMAIL_SENT': 'Report Email Sent',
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
      console.error('Get registry activity logs error:', error);
      res.status(500).json({ error: 'Failed to fetch activity logs' });
    }
  }
);

export default router;
