import express from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validation.js';
import { hashNid, maskNid } from '../utils/crypto.js';
import { logAudit } from '../utils/audit.js';

const router = express.Router();

/**
 * POST /api/applications
 * Create new application (CUSTOMER only)
 */
router.post(
  '/',
  authenticate,
  requireRole(['CUSTOMER']),
  // Note: Validation removed for comprehensive form - validation happens on frontend
  async (req, res) => {
    try {
      const { formData, status, appointmentDate, reportingEntityId } = req.body;
      const userId = req.user.id;

      // Check if customer already has a KIN_ISSUED application (cannot create new applications, including drafts)
      const kinIssuedApp = await prisma.application.findFirst({
        where: {
          customerUserId: userId,
          status: 'KIN_ISSUED',
        },
      });

      if (kinIssuedApp) {
        return res.status(403).json({
          error: 'Cannot create new application. A KIN has already been issued for your account. You cannot create additional applications.',
        });
      }

      // For draft, allow multiple drafts. For submission, check for active applications
      if (status && status !== 'DRAFT') {
        // Double entry prevention: Check if user already has an active application
        const existingApp = await prisma.application.findFirst({
          where: {
            customerUserId: userId,
            status: {
              notIn: ['REJECTED', 'DRAFT', 'KIN_ISSUED'],
            },
          },
        });

        if (existingApp) {
          return res.status(400).json({
            error: 'You already have an active application. Please wait for it to be processed.',
          });
        }

        // Extract NID from formData for validation
        if (formData?.nidNumber) {
          const nidHash = hashNid(formData.nidNumber);
          const existingNid = await prisma.customerProfile.findUnique({
            where: { nidHash },
          });

          if (existingNid) {
            const existingAppWithNid = await prisma.application.findFirst({
              where: {
                customerUserId: existingNid.userId,
                status: {
                  notIn: ['REJECTED', 'DRAFT'],
                },
              },
            });

            if (existingAppWithNid) {
              return res.status(400).json({
                error: 'An application with this NID number already exists and is being processed.',
              });
            }
          }
        }
      }

      // Validate reporting entity exists if provided
      if (reportingEntityId) {
        const reportingEntity = await prisma.user.findUnique({
          where: { id: reportingEntityId, role: 'REPORTING_ENTITY' },
        });
        if (!reportingEntity) {
          return res.status(400).json({ error: 'Invalid reporting entity selected' });
        }
      }

      // Extract form data and prepare JSON
      const formDataJson = formData ? JSON.stringify(formData) : null;

      // Create application
      const application = await prisma.application.create({
        data: {
          customerUserId: userId,
          status: status || 'DRAFT',
          formData: formDataJson,
          appointmentDate: appointmentDate ? new Date(appointmentDate) : null,
          reportingEntityId: reportingEntityId || null,
        },
        include: {
          customerUser: {
            select: {
              email: true,
            },
          },
        },
      });

      await logAudit({
        actorUserId: userId,
        action: status === 'DRAFT' ? 'APPLICATION_DRAFT_SAVED' : 'APPLICATION_CREATED',
        entityType: 'APPLICATION',
        entityId: application.id,
        metadata: { status: application.status },
      });

      res.status(201).json({
        id: application.id,
        status: application.status,
        createdAt: application.createdAt,
      });
    } catch (error) {
      console.error('Create application error:', error);
      res.status(500).json({ error: 'Failed to create application' });
    }
  }
);

/**
 * POST /api/applications/:id/submit
 * Submit application (CUSTOMER only)
 */
router.post(
  '/:id/submit',
  authenticate,
  requireRole(['CUSTOMER']),
  validate(schemas.submitApplication),
  async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const application = await prisma.application.findUnique({
        where: { id },
        include: {
          customerUser: true,
        },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.customerUserId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Check if customer already has a KIN_ISSUED application (cannot submit new applications)
      const kinIssuedApp = await prisma.application.findFirst({
        where: {
          customerUserId: userId,
          status: 'KIN_ISSUED',
        },
      });

      if (kinIssuedApp && kinIssuedApp.id !== id) {
        return res.status(403).json({
          error: 'Cannot submit application. A KIN has already been issued for your account. You cannot submit additional applications.',
        });
      }

      // Allow submitting from DRAFT, SUBMITTED, REJECTED_BY_RE, or REJECTED status
      // (Rejected applications can be corrected and resubmitted as the same application)
      if (!['DRAFT', 'SUBMITTED', 'REJECTED_BY_RE', 'REJECTED'].includes(application.status)) {
        return res.status(400).json({ error: 'Application cannot be submitted from current status' });
      }

      // Validate required fields from formData
      if (!application.formData) {
        return res.status(400).json({ error: 'Application form data is missing' });
      }

      let formData;
      try {
        formData = JSON.parse(application.formData);
      } catch (e) {
        return res.status(400).json({ error: 'Invalid application form data' });
      }

      // Validate appointment date and reporting entity are set
      if (!application.appointmentDate) {
        return res.status(400).json({ error: 'Appointment date is required' });
      }

      if (!application.reportingEntityId) {
        return res.status(400).json({ error: 'Reporting entity is required' });
      }

      const updated = await prisma.application.update({
        where: { id },
        data: {
          status: 'SUBMITTED',
          updatedAt: new Date(),
        },
      });

      await logAudit({
        actorUserId: userId,
        action: 'APPLICATION_SUBMITTED',
        entityType: 'APPLICATION',
        entityId: id,
      });

      res.json({
        id: updated.id,
        status: updated.status,
        message: 'Application submitted successfully',
      });
    } catch (error) {
      console.error('Submit application error:', error);
      res.status(500).json({ error: 'Failed to submit application' });
    }
  }
);

/**
 * GET /api/applications/me
 * Get customer's applications (CUSTOMER only)
 */
router.get(
  '/me',
  authenticate,
  requireRole(['CUSTOMER']),
  async (req, res) => {
    try {
      const userId = req.user.id;

      const applications = await prisma.application.findMany({
        where: { customerUserId: userId },
        include: {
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

      const customerProfile = await prisma.customerProfile.findUnique({
        where: { userId },
        select: {
          nidMasked: true,
          fullName: true,
        },
      });

      // Get reporting entity names for applications
      const reIds = applications
        .map(app => app.reportingEntityId)
        .filter(Boolean);
      const reUsers = await prisma.user.findMany({
        where: { id: { in: reIds } },
        select: { id: true, email: true },
      });
      const reMap = new Map();
      reUsers.forEach(re => {
        // Special handling for re01.user@ckyc.local
        let name;
        if (re.email === 're01.user@ckyc.local') {
          name = 'RE 01';
        } else if (re.email === 're.user@ckyc.local') {
          // Handle old user - map to RE 01 for consistency
          name = 'RE 01';
        } else {
          name = re.email.split('@')[0].replace(/\./g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        }
        reMap.set(re.id, { id: re.id, email: re.email, name });
      });

      const result = applications.map(app => {
        const re = app.reportingEntityId ? reMap.get(app.reportingEntityId) : null;
        
        // Parse formData if exists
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
          appointmentDate: app.appointmentDate,
          reportingEntityId: app.reportingEntityId,
          reportingEntityName: re?.name || null,
          createdAt: app.createdAt,
          updatedAt: app.updatedAt,
          nidMasked: customerProfile?.nidMasked,
          fullName: customerProfile?.fullName || formData?.fullName || null,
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
 * GET /api/applications/:id
 * Get application by ID (CUSTOMER only, for their own applications)
 */
router.get(
  '/:id',
  authenticate,
  requireRole(['CUSTOMER']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const application = await prisma.application.findUnique({
        where: { id },
        include: {
          customerUser: {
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

      if (application.customerUserId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Parse form data if exists
      let formData = null;
      if (application.formData) {
        try {
          formData = JSON.parse(application.formData);
        } catch (e) {
          console.error('Error parsing form data:', e);
        }
      }

      // Get reporting entity name if exists
      let reportingEntityName = null;
      if (application.reportingEntityId) {
        const reportingEntity = await prisma.user.findUnique({
          where: { id: application.reportingEntityId },
          select: { email: true },
        });
        if (reportingEntity) {
          // Special handling for re01.user@ckyc.local and old re.user@ckyc.local
          if (reportingEntity.email === 're01.user@ckyc.local' || reportingEntity.email === 're.user@ckyc.local') {
            reportingEntityName = 'RE 01';
          } else {
            reportingEntityName = reportingEntity.email.split('@')[0].replace(/\./g, ' ').replace(/\b\w/g, l => l.toUpperCase());
          }
        }
      }

      res.json({
        id: application.id,
        status: application.status,
        appointmentDate: application.appointmentDate,
        reportingEntityId: application.reportingEntityId,
        reportingEntityName: reportingEntityName,
        createdAt: application.createdAt,
        updatedAt: application.updatedAt,
        formData,
        documentCount: application.documents.length,
      });
    } catch (error) {
      console.error('Get application error:', error);
      res.status(500).json({ error: 'Failed to fetch application' });
    }
  }
);

/**
 * PUT /api/applications/:id
 * Update application (draft save/update)
 */
router.put(
  '/:id',
  authenticate,
  requireRole(['CUSTOMER']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const { formData, status, appointmentDate, reportingEntityId } = req.body;

      const application = await prisma.application.findUnique({
        where: { id },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.customerUserId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Allow updates to DRAFT applications or rejected applications (RE or Registry)
      const allowedStatusesForUpdate = ['DRAFT', 'REJECTED_BY_RE', 'REJECTED'];
      if (!allowedStatusesForUpdate.includes(application.status) && status === 'DRAFT') {
        return res.status(400).json({ error: 'Cannot update application in current status' });
      }

      // If updating a rejected application, allow status change to DRAFT to enable resubmission
      if ((application.status === 'REJECTED_BY_RE' || application.status === 'REJECTED') && status === 'DRAFT') {
        // Allow this - customer can update and resubmit
      } else if (application.status !== 'DRAFT' && application.status !== 'REJECTED_BY_RE' && application.status !== 'REJECTED') {
        // Don't allow status changes for other statuses
        if (status && status !== application.status) {
          return res.status(400).json({ error: 'Cannot change status of application in current state' });
        }
      }

      // Prepare update data
      const updateData = {
        updatedAt: new Date(),
      };

      if (formData) {
        updateData.formData = JSON.stringify(formData);
      }

      if (status) {
        updateData.status = status;
      }

      if (appointmentDate) {
        updateData.appointmentDate = new Date(appointmentDate);
      }

      if (reportingEntityId) {
        // Validate reporting entity exists
        const reportingEntity = await prisma.user.findUnique({
          where: { id: reportingEntityId, role: 'REPORTING_ENTITY' },
        });
        if (!reportingEntity) {
          return res.status(400).json({ error: 'Invalid reporting entity selected' });
        }
        updateData.reportingEntityId = reportingEntityId;
      }

      const updated = await prisma.application.update({
        where: { id },
        data: updateData,
      });

      await logAudit({
        actorUserId: userId,
        action: status === 'DRAFT' ? 'APPLICATION_DRAFT_SAVED' : 'APPLICATION_UPDATED',
        entityType: 'APPLICATION',
        entityId: id,
        metadata: { status: updated.status },
      });

      res.json({
        id: updated.id,
        status: updated.status,
        updatedAt: updated.updatedAt,
        message: status === 'DRAFT' ? 'Draft saved successfully' : 'Application updated successfully',
      });
    } catch (error) {
      console.error('Update application error:', error);
      res.status(500).json({ error: 'Failed to update application' });
    }
  }
);

/**
 * PUT /api/applications/:id/update-kyc
 * Update KYC information after KIN is issued (CUSTOMER only)
 */
router.put(
  '/:id/update-kyc',
  authenticate,
  requireRole(['CUSTOMER']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const { formData } = req.body;

      if (!formData) {
        return res.status(400).json({ error: 'Form data is required' });
      }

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
              id: true,
              email: true,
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

      if (application.customerUserId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Only allow updates if KIN is issued
      if (application.status !== 'KIN_ISSUED') {
        return res.status(400).json({ 
          error: 'KYC update is only available for applications with KIN issued' 
        });
      }

      // Get existing form data
      let existingFormData = {};
      if (application.formData) {
        try {
          existingFormData = JSON.parse(application.formData);
        } catch (e) {
          console.error('Error parsing existing form data:', e);
        }
      }

      // Track which fields were updated
      const updatedFields = [];
      for (const key in formData) {
        if (formData[key] !== undefined && formData[key] !== existingFormData[key]) {
          updatedFields.push(key);
        }
      }

      // Merge with updated fields (only editable fields should be in formData)
      const updatedFormData = {
        ...existingFormData,
        ...formData,
      };

      // Update application with updated fields tracking
      const updated = await prisma.application.update({
        where: { id },
        data: {
          formData: JSON.stringify(updatedFormData),
          updatedFields: updatedFields.length > 0 ? JSON.stringify(updatedFields) : null,
          updatedAt: new Date(),
        },
      });

      // Get KIN from registry record
      const kin = application.registryRecord?.kin;

      // Create notifications for:
      try {
        // 1. Reporting Entity (if exists)
        if (application.reportingEntityId) {
          try {
            await prisma.notification.create({
              data: {
                userId: application.reportingEntityId,
                applicationId: id,
                type: 'KYC_UPDATE',
                title: 'KYC Information Updated',
                message: `Customer with KIN ${kin || 'N/A'} has updated their KYC information. Please review the updated details.`,
              },
            });
            console.log(`✅ Notification created for Reporting Entity: ${application.reportingEntityId}`);
          } catch (err) {
            console.error('Error creating notification for Reporting Entity:', err);
            // Continue with other notifications even if one fails
          }
        }

        // 2. All BFI users who saved this customer's KYC
        if (kin) {
          try {
            const bfiSavedKycs = await prisma.bfiSavedKyc.findMany({
              where: { kin },
              include: {
                bfiUser: {
                  select: {
                    id: true,
                  },
                },
              },
            });

            // Get unique BFI user IDs
            const bfiUserIds = [...new Set(bfiSavedKycs.map(saved => saved.bfiUser.id))];

            // Create notifications for each BFI user
            for (const bfiUserId of bfiUserIds) {
              try {
                await prisma.notification.create({
                  data: {
                    userId: bfiUserId,
                    applicationId: id,
                    type: 'KYC_UPDATE',
                    title: 'KYC Information Updated',
                    message: `Customer with KIN ${kin} has updated their KYC information. Please review the updated details.`,
                  },
                });
                console.log(`✅ Notification created for BFI user: ${bfiUserId}`);
              } catch (err) {
                console.error(`Error creating notification for BFI user ${bfiUserId}:`, err);
                // Continue with other notifications
              }
            }
          } catch (err) {
            console.error('Error fetching BFI saved KYC records:', err);
          }
        }

        // 3. CKYC Registry (all REGISTRY_ADMIN users)
        try {
          const registryAdmins = await prisma.user.findMany({
            where: { role: 'REGISTRY_ADMIN' },
            select: { id: true },
          });

          for (const admin of registryAdmins) {
            try {
              await prisma.notification.create({
                data: {
                  userId: admin.id,
                  applicationId: id,
                  type: 'KYC_UPDATE',
                  title: 'KYC Information Updated',
                  message: `Customer with KIN ${kin || 'N/A'} has updated their KYC information. Please review the updated details.`,
                },
              });
              console.log(`✅ Notification created for Registry Admin: ${admin.id}`);
            } catch (err) {
              console.error(`Error creating notification for Registry Admin ${admin.id}:`, err);
              // Continue with other notifications
            }
          }
        } catch (err) {
          console.error('Error fetching Registry Admins:', err);
        }
      } catch (notificationError) {
        console.error('Error in notification creation process:', notificationError);
        // Don't fail the entire request if notifications fail
      }

      await logAudit({
        actorUserId: userId,
        action: 'KYC_UPDATED',
        entityType: 'APPLICATION',
        entityId: id,
        metadata: { kin: kin || null },
      });

      res.json({
        id: updated.id,
        status: updated.status,
        message: 'KYC information updated successfully. Notifications have been sent to Reporting Entity, BFI, and CKYC Registry.',
      });
    } catch (error) {
      console.error('Update KYC error:', error);
      res.status(500).json({ error: 'Failed to update KYC information' });
    }
  }
);

/**
 * DELETE /api/applications/:id
 * Delete/Discard draft application
 */
router.delete(
  '/:id',
  authenticate,
  requireRole(['CUSTOMER']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const application = await prisma.application.findUnique({
        where: { id },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.customerUserId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Only allow deletion of DRAFT applications
      if (application.status !== 'DRAFT') {
        return res.status(400).json({ error: 'Can only discard draft applications' });
      }

      await prisma.application.delete({
        where: { id },
      });

      await logAudit({
        actorUserId: userId,
        action: 'APPLICATION_DRAFT_DISCARDED',
        entityType: 'APPLICATION',
        entityId: id,
      });

      res.json({
        message: 'Draft discarded successfully',
      });
    } catch (error) {
      console.error('Delete application error:', error);
      res.status(500).json({ error: 'Failed to discard draft' });
    }
  }
);

/**
 * GET /api/applications/:id/audit-logs
 * Get audit logs for an application (CUSTOMER only, for their own applications)
 */
router.get(
  '/:id/audit-logs',
  authenticate,
  requireRole(['CUSTOMER']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      // Verify application belongs to user
      const application = await prisma.application.findUnique({
        where: { id },
        select: { customerUserId: true },
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (application.customerUserId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Get audit logs for this application
      const logs = await prisma.auditLog.findMany({
        where: {
          entityType: 'APPLICATION',
          entityId: id,
        },
        include: {
          actorUser: {
            select: {
              email: true,
            },
          },
        },
        orderBy: { timestamp: 'desc' },
      });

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
          'APPLICATION_CREATED': 'Application created',
          'APPLICATION_UPDATED': 'Application updated',
          'APPLICATION_SUBMITTED': 'Application submitted',
          'APPLICATION_RE_VERIFIED': 'Verified by Reporting Entity',
          'APPLICATION_FORWARDED': 'Forwarded to CKYC Registry',
          'APPLICATION_APPROVED': 'Approved by Registry',
          'APPLICATION_REJECTED': 'Application rejected',
          'APPLICATION_REJECTED_BY_RE': 'Rejected by Reporting Entity',
          'KIN_TOKEN_CREATED': 'KIN issued - Email sent',
          'KIN_TOKEN_REDEEMED': 'KIN viewed',
        };

        return {
          id: log.id,
          action: actionMessages[log.action] || log.action,
          timestamp: log.timestamp,
          actorEmail: log.actorUser?.email || 'System',
          metadata,
        };
      });

      res.json(result);
    } catch (error) {
      console.error('Get audit logs error:', error);
      res.status(500).json({ error: 'Failed to fetch audit logs' });
    }
  }
);

/**
 * POST /api/applications/fix-kin-status
 * Fix application status for applications that have KIN issued but status is not KIN_ISSUED
 * This is a one-time fix endpoint
 */
router.post(
  '/fix-kin-status',
  authenticate,
  requireRole(['REGISTRY_ADMIN']),
  async (req, res) => {
    try {
      // Find all registry records that have an applicationId
      const registryRecords = await prisma.registryRecord.findMany({
        where: {
          applicationId: {
            not: null,
          },
        },
        include: {
          application: {
            select: {
              id: true,
              status: true,
            },
          },
        },
      });

      let updatedCount = 0;
      const updatedApps = [];

      for (const record of registryRecords) {
        if (record.application && record.application.status !== 'KIN_ISSUED') {
          await prisma.application.update({
            where: { id: record.application.id },
            data: {
              status: 'KIN_ISSUED',
              updatedAt: new Date(),
            },
          });

          updatedApps.push({
            applicationId: record.application.id,
            kin: record.kin,
            oldStatus: record.application.status,
            newStatus: 'KIN_ISSUED',
          });

          updatedCount++;
        }
      }

      res.json({
        message: `Fixed ${updatedCount} application(s) status to KIN_ISSUED`,
        updatedCount,
        updatedApplications: updatedApps,
      });
    } catch (error) {
      console.error('Fix KIN status error:', error);
      res.status(500).json({ error: 'Failed to fix KIN status' });
    }
  }
);

export default router;
